import { describe, expect, it } from "vitest";
import { parseCsv } from "./csvParser";
import { buildXlsx, readSpreadsheetBytes, readXlsx } from "./spreadsheet";

describe("parseCsv", () => {
  it("detecta ponto e vírgula, aspas e quebras de linha CRLF", () => {
    const rows = parseCsv('\uFEFFA;B;C\r\n1;"x;y";"a ""b"""\r\n');
    expect(rows).toEqual([
      ["A", "B", "C"],
      ["1", "x;y", 'a "b"'],
    ]);
  });

  it("detecta vírgula como separador", () => {
    expect(parseCsv("A,B\n1,2")).toEqual([
      ["A", "B"],
      ["1", "2"],
    ]);
  });

  it("rejeita aspas não fechadas", () => {
    expect(() => parseCsv('A;B\n"1;2')).toThrow("aspas");
  });
});

describe("xlsx", () => {
  it("lê o que foi gerado, preservando textos, acentos e caracteres especiais", async () => {
    const bytes = buildXlsx([
      {
        name: "Peças",
        rows: [
          ["SLIM", "PART_NUMBER", "PART_NAME"],
          ["S1", "00123", "Farol & <lente> \"A\""],
          ["S2", "", "Suporte"],
        ],
        textColumns: 3,
        headerRow: true,
      },
      { name: "Outra", rows: [["x"]] },
    ]);

    const rows = await readXlsx(bytes);
    expect(rows).toEqual([
      { line: 1, cells: ["SLIM", "PART_NUMBER", "PART_NAME"] },
      { line: 2, cells: ["S1", "00123", 'Farol & <lente> "A"'] },
      { line: 3, cells: ["S2", "", "Suporte"] },
    ]);
  });

  it("rejeita arquivo que não é xlsx", async () => {
    await expect(readXlsx(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(".xlsx");
  });

  it("escolhe o leitor pela extensão", async () => {
    const csv = new TextEncoder().encode("A;B\n1;2");
    expect(await readSpreadsheetBytes("a.csv", csv)).toHaveLength(2);
    await expect(readSpreadsheetBytes("a.xls", csv)).rejects.toThrow(".xls");
    await expect(readSpreadsheetBytes("a.pdf", csv)).rejects.toThrow("Formato");
  });
});
