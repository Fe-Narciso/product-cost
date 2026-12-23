import { parseCsv } from "./csvParser";

/**
 * Leitura de .xlsx / .csv e geração de .xlsx sem dependências externas.
 * Um .xlsx é um arquivo ZIP com XMLs; a descompressão usa DecompressionStream
 * (nativo dos navegadores atuais e do Node 18+).
 */

export interface RawRow {
  /** Número da linha na planilha (começa em 1). */
  line: number;
  cells: string[];
}

export interface XlsxSheet {
  name: string;
  rows: string[][];
  widths?: number[];
  /** Quantidade de colunas (a partir da A) formatadas como Texto. */
  textColumns?: number;
  /** Deixa a primeira linha em negrito e congelada. */
  headerRow?: boolean;
}

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder("utf-8");

const XLSX_READ_ERROR =
  "Não foi possível ler o arquivo .xlsx. Verifique se ele não está corrompido nem protegido por senha.";

/* ------------------------------------------------------------------ */
/* ZIP: leitura                                                        */
/* ------------------------------------------------------------------ */

interface ZipEntry {
  method: number;
  compressedSize: number;
  localOffset: number;
}

function readZipDirectory(bytes: Uint8Array): Map<string, ZipEntry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = new Map<string, ZipEntry>();

  let eocd = -1;
  const lowest = Math.max(0, bytes.length - 22 - 0xffff);
  for (let i = bytes.length - 22; i >= lowest; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error(XLSX_READ_ERROR);

  const total = view.getUint16(eocd + 10, true);
  let position = view.getUint32(eocd + 16, true);
  if (position === 0xffffffff || total === 0xffff) {
    throw new Error("Arquivo .xlsx muito grande ou em formato ZIP64 não suportado.");
  }

  for (let n = 0; n < total; n += 1) {
    if (position + 46 > bytes.length || view.getUint32(position, true) !== 0x02014b50) {
      throw new Error(XLSX_READ_ERROR);
    }
    const method = view.getUint16(position + 10, true);
    const compressedSize = view.getUint32(position + 20, true);
    const nameLength = view.getUint16(position + 28, true);
    const extraLength = view.getUint16(position + 30, true);
    const commentLength = view.getUint16(position + 32, true);
    const localOffset = view.getUint32(position + 42, true);
    const name = utf8Decoder.decode(
      bytes.subarray(position + 46, position + 46 + nameLength)
    );
    entries.set(name, { method, compressedSize, localOffset });
    position += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error(
      "Este navegador não consegue abrir .xlsx. Atualize o navegador ou use um arquivo CSV."
    );
  }
  const copy = new Uint8Array(data.length);
  copy.set(data);
  const stream = new Blob([copy])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readZipText(
  bytes: Uint8Array,
  entries: Map<string, ZipEntry>,
  name: string
): Promise<string | undefined> {
  const entry = entries.get(name);
  if (!entry) return undefined;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = entry.localOffset;
  if (view.getUint32(offset, true) !== 0x04034b50) throw new Error(XLSX_READ_ERROR);

  const nameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const start = offset + 30 + nameLength + extraLength;
  const raw = bytes.subarray(start, start + entry.compressedSize);

  if (entry.method === 0) return utf8Decoder.decode(raw);
  if (entry.method === 8) return utf8Decoder.decode(await inflateRaw(raw));
  throw new Error(XLSX_READ_ERROR);
}

/* ------------------------------------------------------------------ */
/* XLSX: leitura                                                       */
/* ------------------------------------------------------------------ */

function decodeXml(value: string): string {
  return value
    .replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_match, entity: string) => {
      switch (entity) {
        case "amp":
          return "&";
        case "lt":
          return "<";
        case "gt":
          return ">";
        case "quot":
          return '"';
        case "apos":
          return "'";
        default: {
          const hex = entity[1] === "x" || entity[1] === "X";
          const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
          return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : "";
        }
      }
    })
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_match, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    );
}

function getAttr(attrs: string, name: string): string | undefined {
  const match = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs);
  return match ? decodeXml(match[1]) : undefined;
}

function extractText(fragment: string): string {
  const cleaned = fragment.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "");
  let text = "";
  for (const match of cleaned.matchAll(
    /<(?:\w+:)?t\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?t>)/g
  )) {
    text += decodeXml(match[1] ?? "");
  }
  return text;
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  for (const match of xml.matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)) {
    strings.push(extractText(match[1] ?? ""));
  }
  return strings;
}

function columnIndexFromRef(ref: string): number {
  const match = /^([A-Za-z]+)/.exec(ref);
  if (!match) return -1;
  let index = 0;
  for (const ch of match[1].toUpperCase()) {
    index = index * 26 + (ch.charCodeAt(0) - 64);
  }
  return index - 1;
}

function readCellValue(attrs: string, body: string, shared: string[]): string {
  const type = getAttr(attrs, "t");
  if (type === "inlineStr") return extractText(body);

  const valueMatch = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/.exec(body);
  const raw = valueMatch ? decodeXml(valueMatch[1]) : "";

  switch (type) {
    case "s":
      return shared[Number.parseInt(raw, 10)] ?? "";
    case "b":
      return raw === "1" ? "TRUE" : "FALSE";
    case "e":
      return "";
    default:
      return raw.trim();
  }
}

function parseSheet(xml: string, shared: string[]): RawRow[] {
  const rows: RawRow[] = [];
  let lastRow = 0;

  for (const rowMatch of xml.matchAll(
    /<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g
  )) {
    const rowRef = getAttr(rowMatch[1] ?? "", "r");
    const parsedRow = rowRef ? Number.parseInt(rowRef, 10) : NaN;
    const line = Number.isFinite(parsedRow) ? parsedRow : lastRow + 1;
    lastRow = line;

    const sparse: string[] = [];
    let nextColumn = 0;

    for (const cellMatch of (rowMatch[2] ?? "").matchAll(
      /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g
    )) {
      const attrs = cellMatch[1] ?? "";
      const ref = getAttr(attrs, "r");
      let column = ref ? columnIndexFromRef(ref) : nextColumn;
      if (column < 0) column = nextColumn;
      nextColumn = column + 1;
      sparse[column] = readCellValue(attrs, cellMatch[2] ?? "", shared);
    }

    rows.push({ line, cells: Array.from(sparse, (cell) => cell ?? "") });
  }

  return rows;
}

function resolveFirstSheetPath(workbookXml: string, relsXml: string): string {
  const sheetTag = /<(?:\w+:)?sheet\b([^>]*?)\/?>/.exec(workbookXml);
  const relationId = sheetTag ? /(?:^|\s)\w+:id="([^"]*)"/.exec(sheetTag[1]) : null;

  if (relationId) {
    for (const rel of relsXml.matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
      const attrs = rel[1] ?? "";
      if (getAttr(attrs, "Id") === relationId[1]) {
        const target = getAttr(attrs, "Target");
        if (target) return target.startsWith("/") ? target.slice(1) : `xl/${target}`;
      }
    }
  }
  return "xl/worksheets/sheet1.xml";
}

/** Lê a primeira planilha de um arquivo .xlsx. */
export async function readXlsx(bytes: Uint8Array): Promise<RawRow[]> {
  try {
    const entries = readZipDirectory(bytes);
    const workbook = await readZipText(bytes, entries, "xl/workbook.xml");
    if (workbook === undefined) throw new Error(XLSX_READ_ERROR);

    const rels = (await readZipText(bytes, entries, "xl/_rels/workbook.xml.rels")) ?? "";
    const sheetPath = resolveFirstSheetPath(workbook, rels);
    const sheetXml = await readZipText(bytes, entries, sheetPath);
    if (sheetXml === undefined) throw new Error(XLSX_READ_ERROR);

    const sharedXml = await readZipText(bytes, entries, "xl/sharedStrings.xml");
    const shared = sharedXml ? parseSharedStrings(sharedXml) : [];
    return parseSheet(sheetXml, shared);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Este navegador")) throw error;
    if (error instanceof Error && error.message.includes("ZIP64")) throw error;
    throw new Error(XLSX_READ_ERROR);
  }
}

/* ------------------------------------------------------------------ */
/* CSV e entrada unificada                                             */
/* ------------------------------------------------------------------ */

function decodeTextBytes(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // CSV salvo pelo Excel em português costuma usar Windows-1252.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export async function readSpreadsheetBytes(
  fileName: string,
  bytes: Uint8Array
): Promise<RawRow[]> {
  const name = fileName.toLowerCase();

  if (name.endsWith(".xlsx")) return readXlsx(bytes);

  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    return parseCsv(decodeTextBytes(bytes)).map((cells, index) => ({
      line: index + 1,
      cells,
    }));
  }

  if (name.endsWith(".xls")) {
    throw new Error("O formato .xls (Excel antigo) não é suportado. Salve o arquivo como .xlsx ou .csv.");
  }

  throw new Error("Formato não suportado. Utilize um arquivo .xlsx ou .csv.");
}

export async function readSpreadsheetFile(file: File): Promise<RawRow[]> {
  const buffer = await file.arrayBuffer();
  return readSpreadsheetBytes(file.name, new Uint8Array(buffer));
}

/* ------------------------------------------------------------------ */
/* XLSX: escrita                                                       */
/* ------------------------------------------------------------------ */

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipFile {
  name: string;
  data: Uint8Array;
}

function buildZip(files: ZipFile[]): Uint8Array {
  const prepared = files.map((file) => ({
    name: utf8Encoder.encode(file.name),
    data: file.data,
    crc: crc32(file.data),
    offset: 0,
  }));

  let size = 22;
  for (const file of prepared) {
    size += 30 + file.name.length + file.data.length + 46 + file.name.length;
  }

  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  let pos = 0;

  for (const file of prepared) {
    file.offset = pos;
    view.setUint32(pos, 0x04034b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 0x0800, true);
    view.setUint16(pos + 8, 0, true);
    view.setUint16(pos + 10, 0, true);
    view.setUint16(pos + 12, 33, true);
    view.setUint32(pos + 14, file.crc, true);
    view.setUint32(pos + 18, file.data.length, true);
    view.setUint32(pos + 22, file.data.length, true);
    view.setUint16(pos + 26, file.name.length, true);
    view.setUint16(pos + 28, 0, true);
    out.set(file.name, pos + 30);
    out.set(file.data, pos + 30 + file.name.length);
    pos += 30 + file.name.length + file.data.length;
  }

  const directoryStart = pos;
  for (const file of prepared) {
    view.setUint32(pos, 0x02014b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 20, true);
    view.setUint16(pos + 8, 0x0800, true);
    view.setUint16(pos + 10, 0, true);
    view.setUint16(pos + 12, 0, true);
    view.setUint16(pos + 14, 33, true);
    view.setUint32(pos + 16, file.crc, true);
    view.setUint32(pos + 20, file.data.length, true);
    view.setUint32(pos + 24, file.data.length, true);
    view.setUint16(pos + 28, file.name.length, true);
    view.setUint16(pos + 30, 0, true);
    view.setUint16(pos + 32, 0, true);
    view.setUint16(pos + 34, 0, true);
    view.setUint16(pos + 36, 0, true);
    view.setUint32(pos + 38, 0, true);
    view.setUint32(pos + 42, file.offset, true);
    out.set(file.name, pos + 46);
    pos += 46 + file.name.length;
  }

  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 8, prepared.length, true);
  view.setUint16(pos + 10, prepared.length, true);
  view.setUint32(pos + 12, pos - directoryStart, true);
  view.setUint32(pos + 16, directoryStart, true);

  return out;
}

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function columnLetter(index: number): string {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const remainder = (n - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";

function buildSheetXml(sheet: XlsxSheet): string {
  const textColumns = sheet.textColumns ?? 0;
  const widths = sheet.widths ?? [];

  let cols = "";
  const columnCount = Math.max(widths.length, textColumns);
  for (let i = 0; i < columnCount; i += 1) {
    const width = widths[i] ?? 14;
    const style = i < textColumns ? ' style="1"' : "";
    cols += `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"${style}/>`;
  }

  let rowsXml = "";
  sheet.rows.forEach((row, rowIndex) => {
    let cells = "";
    row.forEach((value, columnIndex) => {
      if (value === "") return;
      const style = sheet.headerRow && rowIndex === 0 ? ' s="2"' : "";
      cells += `<c r="${columnLetter(columnIndex)}${rowIndex + 1}" t="inlineStr"${style}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    });
    rowsXml += `<row r="${rowIndex + 1}">${cells}</row>`;
  });

  const view = sheet.headerRow
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : "";

  return (
    `${XML_HEADER}<worksheet xmlns="${MAIN_NS}">${view}` +
    (cols ? `<cols>${cols}</cols>` : "") +
    `<sheetData>${rowsXml}</sheetData></worksheet>`
  );
}

const STYLES_XML =
  `${XML_HEADER}<styleSheet xmlns="${MAIN_NS}">` +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="3">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
  "</cellXfs>" +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  "</styleSheet>";

/** Gera um arquivo .xlsx simples (texto, cabeçalho em negrito, colunas em formato Texto). */
export function buildXlsx(sheets: XlsxSheet[]): Uint8Array {
  if (sheets.length === 0) throw new Error("Informe ao menos uma planilha.");

  const sheetEntries = sheets.map((_sheet, i) => i + 1);

  const contentTypes =
    `${XML_HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    sheetEntries
      .map(
        (n) =>
          `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join("") +
    "</Types>";

  const rootRels =
    `${XML_HEADER}<Relationships xmlns="${PKG_REL_NS}">` +
    `<Relationship Id="rId1" Type="${REL_NS}/officeDocument" Target="xl/workbook.xml"/>` +
    "</Relationships>";

  const workbook =
    `${XML_HEADER}<workbook xmlns="${MAIN_NS}" xmlns:r="${REL_NS}"><sheets>` +
    sheets
      .map(
        (sheet, i) =>
          `<sheet name="${escapeXml(sheet.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join("") +
    "</sheets></workbook>";

  const workbookRels =
    `${XML_HEADER}<Relationships xmlns="${PKG_REL_NS}">` +
    sheetEntries
      .map(
        (n) =>
          `<Relationship Id="rId${n}" Type="${REL_NS}/worksheet" Target="worksheets/sheet${n}.xml"/>`
      )
      .join("") +
    `<Relationship Id="rId${sheets.length + 1}" Type="${REL_NS}/styles" Target="styles.xml"/>` +
    "</Relationships>";

  const files: ZipFile[] = [
    { name: "[Content_Types].xml", data: utf8Encoder.encode(contentTypes) },
    { name: "_rels/.rels", data: utf8Encoder.encode(rootRels) },
    { name: "xl/workbook.xml", data: utf8Encoder.encode(workbook) },
    { name: "xl/_rels/workbook.xml.rels", data: utf8Encoder.encode(workbookRels) },
    { name: "xl/styles.xml", data: utf8Encoder.encode(STYLES_XML) },
    ...sheets.map((sheet, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: utf8Encoder.encode(buildSheetXml(sheet)),
    })),
  ];

  return buildZip(files);
}

/** Inicia o download de um arquivo gerado no navegador. */
export function downloadBytes(bytes: Uint8Array, fileName: string, mimeType: string): void {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const url = URL.createObjectURL(new Blob([copy], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
