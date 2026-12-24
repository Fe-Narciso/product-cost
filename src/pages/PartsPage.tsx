import { useEffect, useState } from "react";

import type { Part } from "../models/Part";
import { getColors } from "../repositories/colorRepository";

import {
  getParts,
  createPart,
  updatePart,
  togglePartActive
} from "../repositories/partRepository";

import type {
  PartInput
} from "../repositories/partRepository";

const emptyForm: PartInput = {
  slim: "",
  part_number: "",
  part_name: "",
  color_code: "",
  ver: 0,
  active: true
};

function getErrorMessage(err: unknown): string {
  return err instanceof Error
    ? err.message
    : "Ocorreu um erro inesperado.";
}

function primaryGroup(slim: string): string {
  const value = slim.trim();

  return value
    ? value.slice(0, 5)
    : "SEM SLIM";
}

function compareText(a: string, b: string): number {
  return a.localeCompare(
    b,
    undefined,
    { numeric: true }
  );
}

export default function PartsPage() {
  const [parts, setParts] = useState<Part[]>([]);
  const [search, setSearch] = useState("");
  const [availableColors, setAvailableColors] = useState(getColors);

  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [form, setForm] =
    useState<PartInput>({ ...emptyForm });

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [collapsedPrimary, setCollapsedPrimary] =
    useState<Set<string>>(new Set());

  const [collapsedSlim, setCollapsedSlim] =
    useState<Set<string>>(new Set());

  useEffect(() => {
    refresh();
  }, []);

  function refresh() {
    try {
      setParts(getParts());
      setError("");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

function openNew() {
  setAvailableColors(getColors());
  setForm({ ...emptyForm });
  setEditingId(null);
  setError("");
  setNotice("");
  setShowForm(true);
}

function openEdit(part: Part) {
  setAvailableColors(getColors());

  setForm({
    slim: part.slim,
    part_number: part.part_number,
    part_name: part.part_name,
    color_code: part.color_code,
    ver: part.ver,
    active: part.active
  });

  setEditingId(part.id);
  setError("");
  setNotice("");
  setShowForm(true);
}

  function handleSave(event: React.FormEvent) {
    event.preventDefault();

    try {
      if (editingId) {
        updatePart(editingId, form);
      } else {
        createPart(form);
      }

      setShowForm(false);
      setEditingId(null);

      refresh();

      setNotice(
        editingId
          ? "Peça atualizada com sucesso."
          : "Peça cadastrada com sucesso."
      );

    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function handleToggle(part: Part) {
    const action = part.active
      ? "desativar"
      : "reativar";

    if (
      !window.confirm(
        `Deseja ${action} a peça ${part.part_number}?`
      )
    ) {
      return;
    }

    try {
      togglePartActive(part.id);
      refresh();

      setNotice(
        part.active
          ? "Peça desativada."
          : "Peça reativada."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function togglePrimary(key: string) {
    setCollapsedPrimary(prev => {
      const next = new Set(prev);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }

  function toggleSlim(key: string) {
    setCollapsedSlim(prev => {
      const next = new Set(prev);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }

  const normalizedSearch = search
    .trim()
    .toLowerCase();

  const isSearching =
    normalizedSearch.length > 0;

  const filteredParts = parts.filter(part => {
    const searchable = [
      part.slim,
      part.part_number,
      part.part_name,
      part.color_code,
      String(part.ver),
      primaryGroup(part.slim)
    ]
      .join(" ")
      .toLowerCase();

    return searchable.includes(normalizedSearch);
  });

  // Agrupamento:
  // 5 primeiros caracteres do SLIM -> SLIM -> peças.
  const groups = new Map<
    string,
    Map<string, Part[]>
  >();

  for (const part of filteredParts) {
    const primary = primaryGroup(part.slim);
    const slim = part.slim.trim() || "SEM SLIM";

    if (!groups.has(primary)) {
      groups.set(primary, new Map());
    }

    const slimGroups = groups.get(primary)!;

    if (!slimGroups.has(slim)) {
      slimGroups.set(slim, []);
    }

    slimGroups.get(slim)!.push(part);
  }

  const primaryKeys = [...groups.keys()];

  const slimKeys: string[] = [];

  for (const [primary, subgroups] of groups) {
    for (const slim of subgroups.keys()) {
      slimKeys.push(
        JSON.stringify([primary, slim])
      );
    }
  }

  function expandAll() {
    setCollapsedPrimary(new Set());
    setCollapsedSlim(new Set());
  }

  function collapseAll() {
    setCollapsedPrimary(
      new Set(primaryKeys)
    );

    setCollapsedSlim(
      new Set(slimKeys)
    );
  }

  const activeCount = parts.filter(
    p => p.active
  ).length;

  const inactiveCount =
    parts.length - activeCount;

  const totalGroups = new Set(
    parts.map(p => primaryGroup(p.slim))
  ).size;

  return (
    <section className="parts-page">
      <style>{partsStyles}</style>

      {/* CABEÇALHO */}

      <div className="parts-panel">
        <div className="parts-toolbar">
          <div>
            <div className="parts-eyebrow">
              PARTS MASTER
            </div>

            <h2>Cadastro de peças</h2>

            <p>
              Gerencie as peças utilizadas nas cotações.
            </p>
          </div>

          <button
            type="button"
            className="parts-primary-button"
            onClick={openNew}
          >
            + Nova peça
          </button>
        </div>

        {/* INDICADORES */}

        <div className="parts-summary">
          <div>
            <span>Total de peças</span>
            <strong>{parts.length}</strong>
          </div>

          <div>
            <span>Ativas</span>
            <strong>{activeCount}</strong>
          </div>

          <div>
            <span>Inativas</span>
            <strong>{inactiveCount}</strong>
          </div>

          <div>
            <span>Grupos</span>
            <strong>{totalGroups}</strong>
          </div>
        </div>

        {/* PESQUISA E AÇÕES */}

        <div className="parts-search-toolbar">
          <input
            type="search"
            placeholder="Pesquisar PN, nome, SLIM, cor..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Pesquisar peças"
          />

          <button
            type="button"
            className="parts-secondary-button"
            onClick={expandAll}
          >
            Expandir tudo
          </button>

          <button
            type="button"
            className="parts-secondary-button"
            onClick={collapseAll}
          >
            Recolher tudo
          </button>
        </div>

        {error && !showForm && (
          <p role="alert" className="parts-error">
            {error}
          </p>
        )}

        {notice && (
          <p role="status" className="parts-notice">
            {notice}
          </p>
        )}

        {/* GRUPOS */}

        {[...groups.entries()]
          .sort(([a], [b]) => compareText(a, b))
          .map(([primary, slimGroups]) => {
            const primaryClosed =
              !isSearching &&
              collapsedPrimary.has(primary);

            const primaryCount =
              [...slimGroups.values()]
                .reduce(
                  (total, list) =>
                    total + list.length,
                  0
                );

            return (
              <div
                className="parts-group"
                key={primary}
              >
                <button
                  type="button"
                  className="parts-group-header"
                  aria-expanded={!primaryClosed}
                  onClick={() =>
                    togglePrimary(primary)
                  }
                >
                  <span className="parts-arrow">
                    {primaryClosed ? "▸" : "▾"}
                  </span>

                  <strong>
                    GRUPO {primary}
                  </strong>

                  <span className="parts-group-count">
                    {primaryCount} peças
                  </span>
                </button>

                {!primaryClosed &&
                  [...slimGroups.entries()]
                    .sort(([a], [b]) =>
                      compareText(a, b)
                    )
                    .map(([slim, groupParts]) => {
                      const slimKey =
                        JSON.stringify([
                          primary,
                          slim
                        ]);

                      const slimClosed =
                        !isSearching &&
                        collapsedSlim.has(slimKey);

                      const orderedParts =
                        [...groupParts].sort(
                          (a, b) =>
                            compareText(
                              a.part_number,
                              b.part_number
                            ) ||
                            compareText(
                              a.color_code,
                              b.color_code
                            )
                        );

                      return (
                        <div key={slimKey}>
                          <button
                            type="button"
                            className="parts-subgroup-header"
                            aria-expanded={!slimClosed}
                            onClick={() =>
                              toggleSlim(slimKey)
                            }
                          >
                            <span className="parts-arrow">
                              {slimClosed
                                ? "▸"
                                : "▾"}
                            </span>

                            <strong>
                              SLIM {slim}
                            </strong>

                            <span className="parts-subgroup-count">
                              {groupParts.length} peças
                            </span>
                          </button>

                          {!slimClosed && (
                            <div className="parts-table-container">
                              <table className="parts-table">
                                <thead>
                                  <tr>
                                    <th>PN</th>
                                    <th>Nome da peça</th>
                                    <th>Cor</th>
                                    <th>Versão</th>
                                    <th>Status</th>
                                    <th>Ações</th>
                                  </tr>
                                </thead>

                                <tbody>
                                  {orderedParts.map(part => (
                                    <tr key={part.id}>
                                      <td className="parts-pn">
                                        {part.part_number}
                                      </td>

                                      <td
                                        className="parts-name"
                                        title={part.part_name}
                                      >
                                        {part.part_name}
                                      </td>

                                      <td>
                                        {part.color_code || "-"}
                                      </td>

                                      <td>
                                        {part.ver}
                                      </td>

                                      <td>
                                        <span
                                          className={
                                            part.active
                                              ? "parts-status active"
                                              : "parts-status inactive"
                                          }
                                        >
                                          {part.active
                                            ? "Ativa"
                                            : "Inativa"}
                                        </span>
                                      </td>

                                      <td>
                                        <div className="parts-actions">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openEdit(part)
                                            }
                                          >
                                            Editar
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleToggle(part)
                                            }
                                          >
                                            {part.active
                                              ? "Desativar"
                                              : "Reativar"}
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
              </div>
            );
          })}

        {filteredParts.length === 0 && (
          <div className="parts-empty">
            Nenhuma peça encontrada.
          </div>
        )}
      </div>

      {/* MODAL DE CADASTRO / EDIÇÃO */}

      {showForm && (
        <div className="parts-modal-overlay">
          <div
            className="parts-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="part-form-title"
          >
            <div className="parts-modal-header">
              <div>
                <div className="parts-eyebrow">
                  PARTS MASTER
                </div>

                <h3 id="part-form-title">
                  {editingId
                    ? "Editar peça"
                    : "Cadastrar peça"}
                </h3>
              </div>

              <button
                type="button"
                className="parts-close-button"
                aria-label="Fechar"
                onClick={() => {
                  setShowForm(false);
                  setError("");
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSave}>
              <label>
                SLIM *
                <input
                  required
                  value={form.slim}
                  onChange={e =>
                    setForm({
                      ...form,
                      slim: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Número da peça *
                <input
                  required
                  value={form.part_number}
                  onChange={e =>
                    setForm({
                      ...form,
                      part_number: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Nome da peça *
                <input
                  required
                  value={form.part_name}
                  onChange={e =>
                    setForm({
                      ...form,
                      part_name: e.target.value
                    })
                  }
                />
              </label>

             <label>
  Código de cor

  <select
    value={form.color_code}
    onChange={e =>
      setForm({
        ...form,
        color_code: e.target.value
      })
    }
  >
    <option value="">
      Sem cor
    </option>

    {availableColors
      .filter(color =>
        color.active ||
        color.color_code === form.color_code
      )
      .map(color => (
        <option
          key={color.id}
          value={color.color_code}
        >
          {color.color_code} · {color.color_name}
          {!color.active ? " (Inativa)" : ""}
        </option>
      ))}
  </select>
</label>

              <label>
                Versão
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={
                    Number.isNaN(form.ver)
                      ? ""
                      : form.ver
                  }
                  onChange={e =>
                    setForm({
                      ...form,
                      ver:
                        e.target.value === ""
                          ? NaN
                          : Number(e.target.value)
                    })
                  }
                />
              </label>

              <label className="parts-checkbox-label">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={e =>
                    setForm({
                      ...form,
                      active: e.target.checked
                    })
                  }
                />
                Peça ativa
              </label>

              {error && (
                <p role="alert" className="parts-error">
                  {error}
                </p>
              )}

              <div className="parts-modal-actions">
                <button
                  type="button"
                  className="parts-secondary-button"
                  onClick={() => {
                    setShowForm(false);
                    setError("");
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="parts-primary-button"
                >
                  Salvar peça
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

const partsStyles = `
  .parts-page {
    width: 100%;
    padding: 14px;
    background: #f5f6fb;
    border-radius: 12px;
    font-family: Arial, sans-serif;
    color: #27324b;
    box-sizing: border-box;
  }

  .parts-panel {
    background: #ffffff;
    border: 1px solid #e3e7ef;
    border-radius: 12px;
    padding: 18px;
    box-shadow: 0 2px 10px rgba(30,40,80,0.035);
  }

  .parts-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
    margin-bottom: 16px;
  }

  .parts-eyebrow {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 1px;
    color: #778298;
    margin-bottom: 5px;
  }

  .parts-toolbar h2 {
    margin: 0;
    font-size: 20px;
  }

  .parts-toolbar p {
    margin: 5px 0 0;
    color: #778298;
    font-size: 11px;
  }

  .parts-primary-button {
    background: #6752b8;
    color: white;
    border: 1px solid #6752b8;
    border-radius: 7px;
    padding: 8px 13px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .parts-primary-button:hover {
    background: #514095;
  }

  .parts-secondary-button {
    background: white;
    color: #27324b;
    border: 1px solid #e3e7ef;
    border-radius: 7px;
    padding: 8px 11px;
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
  }

  .parts-secondary-button:hover {
    background: #eeeafb;
    color: #514095;
  }

  .parts-summary {
    display: grid;
    grid-template-columns: repeat(auto-fit,minmax(110px,1fr));
    gap: 9px;
    margin-bottom: 16px;
  }

  .parts-summary > div {
    background: #f8f9fc;
    border: 1px solid #edf0f5;
    border-radius: 8px;
    padding: 10px 12px;
  }

  .parts-summary span {
    display: block;
    font-size: 10px;
    color: #778298;
  }

  .parts-summary strong {
    display: block;
    font-size: 20px;
    margin-top: 3px;
    color: #27324b;
  }

  .parts-search-toolbar {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 14px;
  }

  .parts-search-toolbar input {
    flex: 1 1 240px;
    max-width: 440px;
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid #dbe0eb;
    border-radius: 7px;
    font-size: 12px;
  }

  .parts-group {
    border: 1px solid #e0e4ef;
    border-radius: 9px;
    overflow: hidden;
    margin-bottom: 10px;
    background: white;
  }

  .parts-group-header,
  .parts-subgroup-header {
    width: 100%;
    border: 0;
    display: flex;
    align-items: center;
    gap: 9px;
    text-align: left;
    cursor: pointer;
  }

  .parts-group-header {
    background: #eae6fb;
    color: #44358c;
    padding: 11px 13px;
    font-size: 12px;
  }

  .parts-subgroup-header {
    background: #f5f3fc;
    color: #51476e;
    padding: 9px 15px;
    font-size: 11px;
    border-top: 1px solid #e5e3f1;
  }

  .parts-group-header:hover,
  .parts-subgroup-header:hover {
    filter: brightness(0.985);
  }

  .parts-arrow {
    width: 14px;
    flex-shrink: 0;
  }

  .parts-group-count {
    margin-left: auto;
    font-size: 10px;
    background: white;
    color: #6752b8;
    border-radius: 12px;
    padding: 3px 9px;
  }

  .parts-subgroup-count {
    margin-left: auto;
    font-size: 10px;
    color: #778298;
  }

  .parts-table-container {
    overflow-x: auto;
  }

  .parts-table {
    width: 100%;
    min-width: 680px;
    border-collapse: collapse;
    table-layout: fixed;
  }

  .parts-table th {
    padding: 10px 9px;
    text-align: left;
    font-size: 11px;
    color: #64748b;
    background: #f8f9fc;
    border-bottom: 1px solid #e3e7ef;
    white-space: nowrap;
  }

  .parts-table td {
    padding: 6px 9px;
    font-size: 12px;
    height: 34px;
    border-bottom: 1px solid #edf0f5;
    vertical-align: middle;
  }

  .parts-table tbody tr:hover {
    background: #f8f7ff;
  }

  .parts-table th:nth-child(1),
  .parts-table td:nth-child(1) {
    width: 22%;
  }

  .parts-table th:nth-child(2),
  .parts-table td:nth-child(2) {
    width: 31%;
  }

  .parts-table th:nth-child(3),
  .parts-table td:nth-child(3) {
    width: 11%;
  }

  .parts-table th:nth-child(4),
  .parts-table td:nth-child(4) {
    width: 8%;
  }

  .parts-table th:nth-child(5),
  .parts-table td:nth-child(5) {
    width: 12%;
  }

  .parts-table th:nth-child(6),
  .parts-table td:nth-child(6) {
    width: 16%;
  }

  .parts-pn {
    font-weight: 700;
    white-space: nowrap;
  }

  .parts-name {
    color: #526079;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .parts-status {
    display: inline-block;
    padding: 3px 7px;
    border-radius: 5px;
    font-size: 10px;
    font-weight: 600;
  }

  .parts-status.active {
    background: #e7f6ee;
    color: #23734b;
  }

  .parts-status.inactive {
    background: #f1f2f5;
    color: #778298;
  }

  .parts-actions {
    display: flex;
    gap: 4px;
    white-space: nowrap;
  }

  .parts-actions button {
    border: 1px solid #e3e7ef;
    border-radius: 6px;
    background: white;
    color: #27324b;
    padding: 4px 7px;
    font-size: 11px;
    cursor: pointer;
  }

  .parts-actions button:hover {
    background: #eeeafb;
    color: #514095;
  }

  .parts-empty {
    text-align: center;
    padding: 35px;
    color: #778298;
    font-size: 12px;
  }

  .parts-error {
    color: #b91c1c;
    background: #fef2f2;
    border-radius: 7px;
    padding: 10px;
    font-size: 12px;
  }

  .parts-notice {
    color: #166534;
    background: #ecfdf5;
    border-radius: 7px;
    padding: 10px;
    margin-bottom: 12px;
    font-size: 12px;
  }

  .parts-modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15,23,42,0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 1000;
  }

  .parts-modal {
    background: white;
    border-radius: 14px;
    padding: 24px;
    width: 100%;
    max-width: 480px;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: 0 15px 50px rgba(15,23,42,0.2);
  }

  .parts-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 18px;
  }

  .parts-modal-header h3 {
    margin: 0;
    font-size: 18px;
  }

  .parts-close-button {
    border: 0;
    background: #f1f3f8;
    color: #64748b;
    border-radius: 6px;
    width: 30px;
    height: 30px;
    font-size: 20px;
    cursor: pointer;
  }

  .parts-modal form {
    display: flex;
    flex-direction: column;
    gap: 13px;
  }

  .parts-modal label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 11px;
    font-weight: 600;
    color: #526079;
  }

  .parts-modal input {
    padding: 9px 10px;
    border: 1px solid #dbe0eb;
    border-radius: 7px;
    font-size: 12px;
  }

  .parts-modal .parts-checkbox-label {
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }

  .parts-modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 10px;
    padding-top: 14px;
    border-top: 1px solid #e3e7ef;
  }

  .parts-modal-actions button {
    padding: 8px 13px;
  }

  .parts-page button:focus-visible,
  .parts-page input:focus-visible {
    outline: 2px solid #6752b8;
    outline-offset: 2px;
  }

  @media (max-width: 600px) {
    .parts-page {
      padding: 8px;
    }

    .parts-panel {
      padding: 12px;
    }

    .parts-toolbar {
      align-items: flex-start;
    }

    .parts-summary {
      grid-template-columns: repeat(2,1fr);
    }

    .parts-modal {
      padding: 18px;
    }
  }
`;
