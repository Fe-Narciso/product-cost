import { describe, expect, it } from "vitest";
import { buildPartImportPreview, buildPartsTemplate } from "./partImport";
import { readXlsx } from "./spreadsheet";
import type { RawRow } from "./spreadsheet";

function table(...rows: string[][]): RawRow[] {
  return rows.map((cells, index) => ({ line: index + 1, cells }));
}

const HEADER = ["SLIM", "PART_NUMBER", "PART_NAME", "COLOR_CODE", "VER", "ACTIVE"];

describe("buildPartImportPreview", () => {
  it("classifica peças novas e existentes e aplica os padrões", () => {
    const preview = buildPartImportPreview(
      table(HEADER, ["s1", "a100", "Farol", "", "", ""], ["s2", "B200", "Lente", "x1", "1,5", "Não"]),
      [{ part_number: "A100", color_code: "" }]
    );

    expect(preview.fileErrors).toEqual([]);
    expect(preview.counts).toEqual({ total: 2, new: 0 + 1, existing: 1, error: 0 });
    expect(preview.rows[0].status).toBe("EXISTING");
    expect(preview.rows[0].data).toEqual({
      slim: "s1",
      part_number: "a100",
      part_name: "Farol",
      color_code: "",
      ver: 0,
      active: true,
    });
    expect(preview.rows[1].data?.ver).toBe(1.5);
    expect(preview.rows[1].data?.active).toBe(false);
  });

  it("aceita nomes alternativos de colunas e ignora colunas desconhecidas", () => {
    const preview = buildPartImportPreview(
      table(["Número da peça", "Descrição", "SLIM", "Observação"], ["P1", "Nome", "S"]),
      []
    );
    expect(preview.counts.new).toBe(1);
    expect(preview.warnings).toEqual(["Colunas ignoradas: Observação."]);
  });

  it("informa colunas obrigatórias ausentes", () => {
    const preview = buildPartImportPreview(table(["SLIM", "PART_NAME"], ["a", "b"]), []);
    expect(preview.rows).toHaveLength(0);
    expect(preview.fileErrors[0]).toContain("PART_NUMBER");
  });

  it("marca erros por linha preservando o número da linha da planilha", () => {
    const preview = buildPartImportPreview(
      [
        { line: 1, cells: HEADER },
        { line: 2, cells: ["", "", "", "", "", ""] },
        { line: 5, cells: ["s", "p", "n", "", "abc", "talvez"] },
      ],
      []
    );
    expect(preview.counts.total).toBe(1);
    expect(preview.rows[0].line).toBe(5);
    expect(preview.rows[0].status).toBe("ERROR");
    expect(preview.rows[0].messages).toEqual([
      "VER deve ser um número não negativo.",
      "ACTIVE deve ser Sim ou Não.",
    ]);
  });

  it("rejeita duplicadas no arquivo considerando PART_NUMBER + COLOR_CODE", () => {
    const preview = buildPartImportPreview(
      table(HEADER, ["s", "p1", "n", "c", "", ""], ["s", " P1 ", "n", "C", "", ""], ["s", "p1", "n", "", "", ""]),
      []
    );
    expect(preview.rows.map((r) => r.status)).toEqual(["NEW", "ERROR", "NEW"]);
    expect(preview.rows[1].messages[0]).toContain("linha 2");
  });

  it("detecta arquivo vazio", () => {
    expect(buildPartImportPreview([], []).fileErrors).toEqual(["O arquivo está vazio."]);
  });
});

describe("buildPartsTemplate", () => {
  it("gera um modelo xlsx legível com o cabeçalho esperado", async () => {
    const rows = await readXlsx(buildPartsTemplate());
    expect(rows).toEqual([{ line: 1, cells: HEADER }]);
  });
});
