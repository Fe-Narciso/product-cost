import { useState } from "react";
import type { ChangeEvent, CSSProperties } from "react";
import { getParts, importParts } from "../repositories/partRepository";
import type { ImportMode, ImportResult } from "../repositories/partRepository";
import { buildPartImportPreview, buildPartsTemplate } from "../services/partImport";
import type { PartImportPreview, PartImportRow } from "../services/partImport";
import { downloadBytes, readSpreadsheetFile } from "../services/spreadsheet";

const MAX_PREVIEW_ROWS = 200;

const panelStyle: CSSProperties = {
  background: "white",
  border: "1px solid #e2e8f0",
  borderRadius: 14,
  padding: 20,
  marginBottom: 18,
};

const cellStyle: CSSProperties = {
  padding: "6px 8px",
  borderTop: "1px solid #e2e8f0",
  textAlign: "left",
  verticalAlign: "top",
};

function statusLabel(row: PartImportRow, mode: ImportMode): string {
  if (row.status === "NEW") return "Nova";
  if (row.status === "ERROR") return "Erro";
  return mode === "update" ? "Existe: atualizar" : "Existe: ignorar";
}

function statusColor(row: PartImportRow): string {
  if (row.status === "ERROR") return "#b91c1c";
  if (row.status === "NEW") return "#166534";
  return "#92400e";
}

function summarize(result: ImportResult): string {
  const parts = [`${result.created} criada(s)`];
  parts.push(`${result.updated} atualizada(s)`);
  parts.push(`${result.unchanged} sem alteração`);
  parts.push(`${result.skipped} ignorada(s) por já existirem`);
  return parts.join(", ");
}

export default function PartsImport({ onImported }: { onImported: () => void }) {
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<PartImportPreview | null>(null);
  const [mode, setMode] = useState<ImportMode>("skip");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setBusy(true);
    setError("");
    setResult(null);
    setPreview(null);
    setFileName(file.name);

    try {
      const table = await readSpreadsheetFile(file);
      setPreview(buildPartImportPreview(table, getParts()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível ler o arquivo.");
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    downloadBytes(
      buildPartsTemplate(),
      "modelo_importacao_pecas.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
  }

  function confirmImport() {
    if (!preview) return;
    setError("");

    try {
      const records = preview.rows.flatMap((row) => (row.data ? [row.data] : []));
      const outcome = importParts(records, mode);
      setResult(outcome);
      setPreview(null);
      onImported();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível importar as peças.");
    }
  }

  const counts = preview?.counts;
  const toApply = counts ? (mode === "update" ? counts.new + counts.existing : counts.new) : 0;

  const shownRows = preview
    ? [...preview.rows]
        .sort((a, b) => Number(b.status === "ERROR") - Number(a.status === "ERROR") || a.line - b.line)
        .slice(0, MAX_PREVIEW_ROWS)
    : [];

  return (
    <details style={panelStyle}>
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>
        Importar peças em lote (Excel ou CSV)
      </summary>

      <div style={{ marginTop: 16 }}>
        <p style={{ color: "#64748b", marginTop: 0 }}>
          Colunas: SLIM, PART_NUMBER e PART_NAME (obrigatórias); COLOR_CODE, VER e ACTIVE
          (opcionais). VER em branco = 0; ACTIVE em branco = Sim. A chave única da peça é
          PART_NUMBER + COLOR_CODE.
        </p>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" onClick={downloadTemplate}>
            Baixar modelo (.xlsx)
          </button>
          <input
            type="file"
            aria-label="Arquivo de peças"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleFile}
            disabled={busy}
          />
        </div>

        {busy && <p role="status">Lendo {fileName}...</p>}
        {error && (
          <p role="alert" style={{ color: "#b91c1c" }}>
            {error}
          </p>
        )}
        {result && (
          <p role="status" style={{ color: "#166534" }}>
            Importação concluída: {summarize(result)}.
          </p>
        )}

        {preview && (
          <div style={{ marginTop: 16 }}>
            <strong>{fileName}</strong>

            {preview.fileErrors.map((message) => (
              <p key={message} role="alert" style={{ color: "#b91c1c" }}>
                {message}
              </p>
            ))}
            {preview.warnings.map((message) => (
              <p key={message} style={{ color: "#92400e" }}>
                {message}
              </p>
            ))}

            {counts && counts.total > 0 && (
              <>
                <p>
                  {counts.total} linha(s) lida(s): <strong>{counts.new}</strong> nova(s),{" "}
                  <strong>{counts.existing}</strong> já existente(s),{" "}
                  <strong style={{ color: counts.error ? "#b91c1c" : undefined }}>
                    {counts.error}
                  </strong>{" "}
                  com erro.
                </p>

                <fieldset style={{ border: 0, padding: 0, margin: "8px 0" }}>
                  <legend style={{ fontWeight: 600 }}>Peças já cadastradas</legend>
                  <label style={{ marginRight: 16 }}>
                    <input
                      type="radio"
                      name="parts-import-mode"
                      checked={mode === "skip"}
                      onChange={() => setMode("skip")}
                    />{" "}
                    Ignorar
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="parts-import-mode"
                      checked={mode === "update"}
                      onChange={() => setMode("update")}
                    />{" "}
                    Atualizar SLIM, nome, versão e status
                  </label>
                </fieldset>

                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr>
                        {["Linha", "Situação", "SLIM", "PART_NUMBER", "COLOR_CODE", "PART_NAME", "VER", "ACTIVE", "Observações"].map(
                          (title) => (
                            <th key={title} style={{ ...cellStyle, borderTop: 0 }}>
                              {title}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {shownRows.map((row) => (
                        <tr key={row.line}>
                          <td style={cellStyle}>{row.line}</td>
                          <td style={{ ...cellStyle, color: statusColor(row), fontWeight: 600 }}>
                            {statusLabel(row, mode)}
                          </td>
                          <td style={cellStyle}>{row.raw.slim}</td>
                          <td style={cellStyle}>{row.raw.part_number}</td>
                          <td style={cellStyle}>{row.raw.color_code}</td>
                          <td style={cellStyle}>{row.raw.part_name}</td>
                          <td style={cellStyle}>{row.raw.ver}</td>
                          <td style={cellStyle}>{row.raw.active}</td>
                          <td style={{ ...cellStyle, color: "#b91c1c" }}>{row.messages.join(" ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {counts.total > MAX_PREVIEW_ROWS && (
                  <p style={{ color: "#64748b" }}>
                    Exibindo {MAX_PREVIEW_ROWS} de {counts.total} linhas (erros primeiro).
                  </p>
                )}

                <p style={{ color: "#64748b" }}>
                  Linhas com erro não serão importadas. A importação é gravada de uma só vez
                  neste navegador.
                </p>
                <button type="button" onClick={confirmImport} disabled={toApply === 0}>
                  Importar {toApply} peça(s)
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
