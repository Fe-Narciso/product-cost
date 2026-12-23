import { buildXlsx } from "./spreadsheet";
import type { RawRow } from "./spreadsheet";

export type PartImportField =
  | "slim"
  | "part_number"
  | "part_name"
  | "color_code"
  | "ver"
  | "active";

export interface PartImportData {
  slim: string;
  part_number: string;
  part_name: string;
  color_code: string;
  ver: number;
  active: boolean;
}

export type PartImportStatus = "NEW" | "EXISTING" | "ERROR";

export interface PartImportRow {
  line: number;
  status: PartImportStatus;
  data: PartImportData | null;
  /** Valores lidos da planilha (úteis para exibir linhas com erro). */
  raw: Record<PartImportField, string>;
  messages: string[];
}

export interface PartImportPreview {
  rows: PartImportRow[];
  fileErrors: string[];
  warnings: string[];
  counts: { total: number; new: number; existing: number; error: number };
}

export interface ExistingPartKey {
  part_number: string;
  color_code: string;
}

export const PART_IMPORT_HEADERS = [
  "SLIM",
  "PART_NUMBER",
  "PART_NAME",
  "COLOR_CODE",
  "VER",
  "ACTIVE",
] as const;

const REQUIRED_FIELDS: PartImportField[] = ["slim", "part_number", "part_name"];

const FIELD_LABELS: Record<PartImportField, string> = {
  slim: "SLIM",
  part_number: "PART_NUMBER",
  part_name: "PART_NAME",
  color_code: "COLOR_CODE",
  ver: "VER",
  active: "ACTIVE",
};

const HEADER_ALIASES = new Map<string, PartImportField>([
  ["SLIM", "slim"],
  ["PART_NUMBER", "part_number"],
  ["PARTNUMBER", "part_number"],
  ["PN", "part_number"],
  ["NUMERO_DA_PECA", "part_number"],
  ["NUMERO_PECA", "part_number"],
  ["PART_NAME", "part_name"],
  ["PARTNAME", "part_name"],
  ["NOME_DA_PECA", "part_name"],
  ["NOME_PECA", "part_name"],
  ["DESCRICAO", "part_name"],
  ["COLOR_CODE", "color_code"],
  ["COLORCODE", "color_code"],
  ["CODIGO_DE_COR", "color_code"],
  ["COR", "color_code"],
  ["VER", "ver"],
  ["VERSAO", "ver"],
  ["VERSION", "ver"],
  ["ACTIVE", "active"],
  ["ATIVO", "active"],
  ["STATUS", "active"],
]);

/** Mesma normalização usada pelo partRepository para comparar peças. */
function normalizeKeyText(value: string): string {
  return value.trim().toUpperCase();
}

export function partKey(partNumber: string, colorCode: string): string {
  return `${normalizeKeyText(partNumber)}|${normalizeKeyText(colorCode)}`;
}

function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function parseVersion(raw: string): number | null {
  const text = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function parseActive(raw: string): boolean | null {
  switch (normalizeHeader(raw)) {
    case "SIM":
    case "S":
    case "TRUE":
    case "VERDADEIRO":
    case "YES":
    case "Y":
    case "1":
    case "ATIVO":
      return true;
    case "NAO":
    case "N":
    case "FALSE":
    case "FALSO":
    case "NO":
    case "0":
    case "INATIVO":
      return false;
    default:
      return null;
  }
}

function emptyPreview(fileErrors: string[], warnings: string[] = []): PartImportPreview {
  return {
    rows: [],
    fileErrors,
    warnings,
    counts: { total: 0, new: 0, existing: 0, error: 0 },
  };
}

/**
 * Valida as linhas de uma planilha de peças sem gravar nada.
 * Chave única: PART_NUMBER + COLOR_CODE (igual ao cadastro manual).
 */
export function buildPartImportPreview(
  table: RawRow[],
  existing: ExistingPartKey[]
): PartImportPreview {
  const filled = table.filter((row) => row.cells.some((cell) => cell.trim() !== ""));
  if (filled.length === 0) return emptyPreview(["O arquivo está vazio."]);

  const [header, ...dataRows] = filled;
  const columns: Partial<Record<PartImportField, number>> = {};
  const warnings: string[] = [];
  const ignored: string[] = [];

  header.cells.forEach((title, index) => {
    const normalized = normalizeHeader(title);
    if (!normalized) return;
    const field = HEADER_ALIASES.get(normalized);
    if (!field) {
      ignored.push(title.trim());
      return;
    }
    if (columns[field] !== undefined) {
      warnings.push(`Coluna ${FIELD_LABELS[field]} repetida; foi usada a primeira.`);
      return;
    }
    columns[field] = index;
  });

  const missing = REQUIRED_FIELDS.filter((field) => columns[field] === undefined);
  if (missing.length > 0) {
    return emptyPreview(
      [
        `Colunas obrigatórias ausentes: ${missing.map((f) => FIELD_LABELS[f]).join(", ")}. ` +
          `A primeira linha deve conter os nomes das colunas.`,
      ],
      warnings
    );
  }
  if (ignored.length > 0) warnings.push(`Colunas ignoradas: ${ignored.join(", ")}.`);
  if (dataRows.length === 0) {
    return emptyPreview(["O arquivo possui cabeçalho, mas nenhuma linha de dados."], warnings);
  }

  const existingKeys = new Set(existing.map((p) => partKey(p.part_number, p.color_code)));
  const firstLineByKey = new Map<string, number>();
  const rows: PartImportRow[] = [];

  for (const source of dataRows) {
    const read = (field: PartImportField): string => {
      const index = columns[field];
      return index === undefined ? "" : (source.cells[index] ?? "").trim();
    };

    const raw: Record<PartImportField, string> = {
      slim: read("slim"),
      part_number: read("part_number"),
      part_name: read("part_name"),
      color_code: read("color_code"),
      ver: read("ver"),
      active: read("active"),
    };

    const messages: string[] = [];
    if (!raw.slim) messages.push("SLIM é obrigatório.");
    if (!raw.part_number) messages.push("PART_NUMBER é obrigatório.");
    if (!raw.part_name) messages.push("PART_NAME é obrigatório.");

    let ver = 0;
    if (raw.ver !== "") {
      const parsed = parseVersion(raw.ver);
      if (parsed === null) messages.push("VER deve ser um número não negativo.");
      else ver = parsed;
    }

    let active = true;
    if (raw.active !== "") {
      const parsed = parseActive(raw.active);
      if (parsed === null) messages.push("ACTIVE deve ser Sim ou Não.");
      else active = parsed;
    }

    if (messages.length > 0) {
      rows.push({ line: source.line, status: "ERROR", data: null, raw, messages });
      continue;
    }

    const key = partKey(raw.part_number, raw.color_code);
    const firstLine = firstLineByKey.get(key);
    if (firstLine !== undefined) {
      rows.push({
        line: source.line,
        status: "ERROR",
        data: null,
        raw,
        messages: [`Repete PART_NUMBER + COLOR_CODE da linha ${firstLine}.`],
      });
      continue;
    }
    firstLineByKey.set(key, source.line);

    rows.push({
      line: source.line,
      status: existingKeys.has(key) ? "EXISTING" : "NEW",
      data: {
        slim: raw.slim,
        part_number: raw.part_number,
        part_name: raw.part_name,
        color_code: raw.color_code,
        ver,
        active,
      },
      raw,
      messages: [],
    });
  }

  return {
    rows,
    fileErrors: [],
    warnings,
    counts: {
      total: rows.length,
      new: rows.filter((r) => r.status === "NEW").length,
      existing: rows.filter((r) => r.status === "EXISTING").length,
      error: rows.filter((r) => r.status === "ERROR").length,
    },
  };
}

/** Modelo .xlsx: aba "Peças" só com o cabeçalho e aba "Instruções". */
export function buildPartsTemplate(): Uint8Array {
  return buildXlsx([
    {
      name: "Peças",
      rows: [[...PART_IMPORT_HEADERS]],
      widths: [16, 22, 36, 14, 10, 10],
      textColumns: 6,
      headerRow: true,
    },
    {
      name: "Instruções",
      widths: [16, 14, 90],
      headerRow: true,
      rows: [
        ["Coluna", "Obrigatória", "Descrição"],
        ["SLIM", "Sim", "Identificador SLIM da peça."],
        ["PART_NUMBER", "Sim", "Número da peça. Mantenha a coluna em formato Texto para não perder zeros à esquerda."],
        ["PART_NAME", "Sim", "Nome da peça."],
        ["COLOR_CODE", "Não", "Código de cor. Em branco = sem código de cor. A chave única da peça é PART_NUMBER + COLOR_CODE."],
        ["VER", "Não", "Versão (número, aceita decimais). Em branco = 0."],
        ["ACTIVE", "Não", "Sim ou Não. Em branco = Sim."],
        ["", "", ""],
        ["Observações", "", "Preencha a aba Peças a partir da linha 2. A primeira linha deve manter os nomes das colunas."],
        ["", "", "Peças já cadastradas (mesmo PART_NUMBER + COLOR_CODE) são ignoradas ou atualizadas, conforme a opção escolhida na tela de importação."],
      ],
    },
  ]);
}
