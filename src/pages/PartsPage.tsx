import { useEffect, useState } from "react";

import type { Part } from "../models/Part";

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

export default function PartsPage() {
  const [parts, setParts] = useState<Part[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [form, setForm] =
    useState<PartInput>({ ...emptyForm });

  const [error, setError] = useState("");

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

  function getErrorMessage(err: unknown): string {
    return err instanceof Error
      ? err.message
      : "Ocorreu um erro inesperado.";
  }

  function openNew() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  function openEdit(part: Part) {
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
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  const filteredParts = parts.filter((part) => {
    const text = [
      part.slim,
      part.part_number,
      part.part_name,
      part.color_code,
      String(part.ver)
    ].join(" ").toLowerCase();

    return text.includes(search.toLowerCase());
  });

  return (
    <section className="parts-page">
      <div className="parts-toolbar">
        <div>
          <h3>Cadastro de peças</h3>
          <p>
            Gerencie as peças utilizadas nas cotações.
          </p>
        </div>

        <button
          type="button"
          className="primary-button"
          onClick={openNew}
        >
          + Nova peça
        </button>
      </div>

      <div className="parts-summary">
        <div>
          <strong>{parts.length}</strong>
          <span>Total de peças</span>
        </div>

        <div>
          <strong>
            {parts.filter((p) => p.active).length}
          </strong>
          <span>Ativas</span>
        </div>

        <div>
          <strong>
            {parts.filter((p) => !p.active).length}
          </strong>
          <span>Inativas</span>
        </div>
      </div>

      <div className="parts-search">
        <input
          type="search"
          placeholder="Pesquisar por SLIM, número ou nome..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && !showForm && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      <div className="parts-table-container">
        <table className="parts-table">
          <thead>
            <tr>
              <th>SLIM</th>
              <th>Número</th>
              <th>Nome</th>
              <th>Cor</th>
              <th>Versão</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>

          <tbody>
            {filteredParts.map((part) => (
              <tr key={part.id}>
                <td>{part.slim}</td>
                <td>{part.part_number}</td>
                <td>{part.part_name}</td>
                <td>{part.color_code || "-"}</td>
                <td>{part.ver}</td>

                <td>
                  <span
                    className={
                      part.active
                        ? "part-status active"
                        : "part-status inactive"
                    }
                  >
                    {part.active ? "Ativa" : "Inativa"}
                  </span>
                </td>

                <td>
                  <div className="parts-actions">
                    <button
                      type="button"
                      onClick={() => openEdit(part)}
                    >
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggle(part)}
                    >
                      {part.active
                        ? "Desativar"
                        : "Reativar"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {filteredParts.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-message">
                  Nenhuma peça encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="modal-overlay">
          <div
            className="parts-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="part-form-title"
          >
            <h3 id="part-form-title">
              {editingId
                ? "Editar peça"
                : "Cadastrar peça"}
            </h3>

            <form onSubmit={handleSave}>
              <label>
                SLIM *
                <input
                  required
                  value={form.slim}
                  onChange={(e) =>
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
                  onChange={(e) =>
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
                  onChange={(e) =>
                    setForm({
                      ...form,
                      part_name: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Código de cor
                <input
                  value={form.color_code}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      color_code: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Versão
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={form.ver}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      ver: e.target.value === ""
                        ? NaN
                        : Number(e.target.value)
                    })
                  }
                />
              </label>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      active: e.target.checked
                    })
                  }
                />
                Peça ativa
              </label>

              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setError("");
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="primary-button"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{partsStyles}</style>
    </section>
  );
}

const partsStyles = `
  .parts-page {
    width: 100%;
  }

  .parts-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    margin-bottom: 24px;
  }

  .parts-toolbar h3 {
    margin: 0 0 6px;
    font-size: 22px;
  }

  .parts-toolbar p {
    margin: 0;
    color: #64748b;
  }

  .primary-button {
    background: #2563eb;
    color: white;
    border: none;
    border-radius: 8px;
    padding: 11px 18px;
    cursor: pointer;
  }

  .primary-button:hover {
    background: #1d4ed8;
  }

  .parts-summary {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
    margin-bottom: 24px;
  }

  .parts-summary > div {
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 20px;
  }

  .parts-summary strong {
    display: block;
    font-size: 28px;
    color: #1e293b;
  }

  .parts-summary span {
    font-size: 13px;
    color: #64748b;
  }

  .parts-search {
    margin-bottom: 20px;
  }

  .parts-search input {
    width: 100%;
    max-width: 450px;
    padding: 12px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
  }

  .parts-table-container {
    overflow-x: auto;
    background: white;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
  }

  .parts-table {
    width: 100%;
    border-collapse: collapse;
    min-width: 850px;
  }

  .parts-table th,
  .parts-table td {
    padding: 14px;
    text-align: left;
    border-bottom: 1px solid #e2e8f0;
  }

  .parts-table th {
    background: #f8fafc;
    font-size: 12px;
    color: #64748b;
  }

  .parts-table td {
    font-size: 13px;
  }

  .parts-actions {
    display: flex;
    gap: 8px;
  }

  .parts-actions button {
    padding: 7px 10px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: white;
    cursor: pointer;
  }

  .part-status {
    padding: 5px 9px;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 600;
  }

  .part-status.active {
    background: #dcfce7;
    color: #166534;
  }

  .part-status.inactive {
    background: #fee2e2;
    color: #991b1b;
  }

  .empty-message {
    text-align: center !important;
    padding: 35px !important;
    color: #64748b;
  }

  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 1000;
  }

  .parts-modal {
    background: white;
    border-radius: 14px;
    padding: 28px;
    width: 100%;
    max-width: 480px;
    max-height: 90vh;
    overflow-y: auto;
  }

  .parts-modal form {
    display: flex;
    flex-direction: column;
    gap: 15px;
  }

  .parts-modal label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
  }

  .parts-modal input {
    padding: 10px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
  }

  .parts-modal .checkbox-label {
    flex-direction: row;
    align-items: center;
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 15px;
  }

  .modal-actions button {
    padding: 10px 16px;
    border-radius: 7px;
    cursor: pointer;
  }

  .form-error {
    color: #b91c1c;
    font-size: 13px;
  }

  @media (max-width: 600px) {
    .parts-toolbar {
      align-items: flex-start;
      flex-direction: column;
    }

    .parts-summary {
      grid-template-columns: 1fr;
    }
  }
`;
