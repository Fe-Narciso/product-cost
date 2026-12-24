import { useEffect, useState } from "react";

import type { Color } from "../models/Color";

import {
  getColors,
  createColor,
  updateColor,
  toggleColorActive
} from "../repositories/colorRepository";

import type {
  ColorInput
} from "../repositories/colorRepository";

const emptyForm: ColorInput = {
  color_code: "",
  color_name: "",
  active: true
};

export default function ColorsPage() {
  const [colors, setColors] = useState<Color[]>([]);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [form, setForm] =
    useState<ColorInput>({ ...emptyForm });

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    refresh();
  }, []);

  function getErrorMessage(err: unknown): string {
    return err instanceof Error
      ? err.message
      : "Ocorreu um erro inesperado.";
  }

  function refresh() {
    try {
      setColors(getColors());
      setError("");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function openNew() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  function openEdit(color: Color) {
    setForm({
      color_code: color.color_code,
      color_name: color.color_name,
      active: color.active
    });

    setEditingId(color.id);
    setError("");
    setShowForm(true);
  }

  function handleSave(event: React.FormEvent) {
    event.preventDefault();

    try {
      const wasEditing = Boolean(editingId);

      if (editingId) {
        updateColor(editingId, form);
      } else {
        createColor(form);
      }

      setShowForm(false);
      setEditingId(null);

      refresh();

      setNotice(
        wasEditing
          ? "Cor atualizada com sucesso."
          : "Cor cadastrada com sucesso."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function handleToggle(color: Color) {
    const action = color.active
      ? "desativar"
      : "reativar";

    if (
      !window.confirm(
        `Deseja ${action} a cor ${color.color_code}?`
      )
    ) {
      return;
    }

    try {
      toggleColorActive(color.id);
      refresh();

      setNotice(
        color.active
          ? "Cor desativada."
          : "Cor reativada."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  const filteredColors = colors.filter(color => {
    const value = [
      color.color_code,
      color.color_name
    ]
      .join(" ")
      .toLowerCase();

    return value.includes(
      search.trim().toLowerCase()
    );
  });

  const activeCount = colors.filter(
    color => color.active
  ).length;

  const inactiveCount =
    colors.length - activeCount;

  return (
    <section className="colors-page">
      <style>{colorsStyles}</style>

      <div className="colors-panel">

        {/* CABEÇALHO */}

        <div className="colors-toolbar">
          <div>
            <div className="colors-eyebrow">
              COLORS MASTER
            </div>

            <h2>Catálogo de cores</h2>

            <p>
              Gerencie as cores disponíveis
              para o cadastro de peças.
            </p>
          </div>

          <button
            type="button"
            className="colors-primary-button"
            onClick={openNew}
          >
            + Nova cor
          </button>
        </div>

        {/* INDICADORES */}

        <div className="colors-summary">
          <div>
            <span>Total de cores</span>
            <strong>{colors.length}</strong>
          </div>

          <div>
            <span>Ativas</span>
            <strong>{activeCount}</strong>
          </div>

          <div>
            <span>Inativas</span>
            <strong>{inactiveCount}</strong>
          </div>
        </div>

        {/* PESQUISA */}

        <div className="colors-search">
          <input
            type="search"
            placeholder="Pesquisar código ou nome da cor..."
            value={search}
            onChange={e =>
              setSearch(e.target.value)
            }
          />
        </div>

        {error && !showForm && (
          <p role="alert" className="colors-error">
            {error}
          </p>
        )}

        {notice && (
          <p role="status" className="colors-notice">
            {notice}
          </p>
        )}

        {/* TABELA */}

        <div className="colors-table-container">
          <table className="colors-table">
            <thead>
              <tr>
                <th>Código da cor</th>
                <th>Nome da cor</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              {filteredColors.map(color => (
                <tr key={color.id}>
                  <td className="colors-code">
                    {color.color_code}
                  </td>

                  <td className="colors-name">
                    {color.color_name}
                  </td>

                  <td>
                    <span
                      className={
                        color.active
                          ? "colors-status active"
                          : "colors-status inactive"
                      }
                    >
                      {color.active
                        ? "Ativa"
                        : "Inativa"}
                    </span>
                  </td>

                  <td>
                    <div className="colors-actions">
                      <button
                        type="button"
                        onClick={() =>
                          openEdit(color)
                        }
                      >
                        Editar
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleToggle(color)
                        }
                      >
                        {color.active
                          ? "Desativar"
                          : "Reativar"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredColors.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="colors-empty"
                  >
                    Nenhuma cor encontrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL */}

      {showForm && (
        <div className="colors-modal-overlay">
          <div
            className="colors-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="color-form-title"
          >
            <div className="colors-modal-header">
              <div>
                <div className="colors-eyebrow">
                  COLORS MASTER
                </div>

                <h3 id="color-form-title">
                  {editingId
                    ? "Editar cor"
                    : "Cadastrar cor"}
                </h3>
              </div>

              <button
                type="button"
                className="colors-close-button"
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
                Código da cor *
                <input
                  required
                  maxLength={30}
                  value={form.color_code}
                  onChange={e =>
                    setForm({
                      ...form,
                      color_code:
                        e.target.value.toUpperCase()
                    })
                  }
                />
              </label>

              <label>
                Nome da cor *
                <input
                  required
                  value={form.color_name}
                  onChange={e =>
                    setForm({
                      ...form,
                      color_name: e.target.value
                    })
                  }
                />
              </label>

              <label className="colors-checkbox-label">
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

                Cor ativa
              </label>

              {error && (
                <p role="alert" className="colors-error">
                  {error}
                </p>
              )}

              <div className="colors-modal-actions">
                <button
                  type="button"
                  className="colors-secondary-button"
                  onClick={() => {
                    setShowForm(false);
                    setError("");
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="colors-primary-button"
                >
                  Salvar cor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

const colorsStyles = `
  .colors-page {
    width: 100%;
    padding: 14px;
    background: #f5f6fb;
    border-radius: 12px;
    font-family: Arial, sans-serif;
    color: #27324b;
    box-sizing: border-box;
  }

  .colors-panel {
    background: white;
    border: 1px solid #e3e7ef;
    border-radius: 12px;
    padding: 18px;
    box-shadow: 0 2px 10px rgba(30,40,80,0.035);
  }

  .colors-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
    margin-bottom: 16px;
  }

  .colors-eyebrow {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 1px;
    color: #778298;
    margin-bottom: 5px;
  }

  .colors-toolbar h2 {
    margin: 0;
    font-size: 20px;
  }

  .colors-toolbar p {
    margin: 5px 0 0;
    color: #778298;
    font-size: 11px;
  }

  .colors-primary-button {
    background: #6752b8;
    color: white;
    border: 1px solid #6752b8;
    border-radius: 7px;
    padding: 8px 13px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .colors-primary-button:hover {
    background: #514095;
  }

  .colors-secondary-button {
    background: white;
    color: #27324b;
    border: 1px solid #e3e7ef;
    border-radius: 7px;
    padding: 8px 11px;
    font-size: 12px;
    cursor: pointer;
  }

  .colors-summary {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9px;
    margin-bottom: 16px;
  }

  .colors-summary > div {
    background: #f8f9fc;
    border: 1px solid #edf0f5;
    border-radius: 8px;
    padding: 10px 12px;
  }

  .colors-summary span {
    display: block;
    font-size: 10px;
    color: #778298;
  }

  .colors-summary strong {
    display: block;
    font-size: 20px;
    margin-top: 3px;
  }

  .colors-search {
    margin-bottom: 14px;
  }

  .colors-search input {
    width: 100%;
    max-width: 440px;
    padding: 8px 10px;
    border: 1px solid #dbe0eb;
    border-radius: 7px;
    font-size: 12px;
  }

  .colors-table-container {
    overflow-x: auto;
    border: 1px solid #e3e7ef;
    border-radius: 9px;
  }

  .colors-table {
    width: 100%;
    min-width: 580px;
    border-collapse: collapse;
  }

  .colors-table th {
    background: #f8f9fc;
    color: #64748b;
    font-size: 11px;
    text-align: left;
    padding: 10px 9px;
    border-bottom: 1px solid #e3e7ef;
  }

  .colors-table td {
    font-size: 12px;
    padding: 7px 9px;
    height: 34px;
    border-bottom: 1px solid #edf0f5;
  }

  .colors-table tbody tr:hover {
    background: #f8f7ff;
  }

  .colors-code {
    font-weight: 700;
    color: #44358c;
  }

  .colors-name {
    color: #526079;
  }

  .colors-status {
    display: inline-block;
    padding: 3px 7px;
    border-radius: 5px;
    font-size: 10px;
    font-weight: 600;
  }

  .colors-status.active {
    background: #e7f6ee;
    color: #23734b;
  }

  .colors-status.inactive {
    background: #f1f2f5;
    color: #778298;
  }

  .colors-actions {
    display: flex;
    gap: 5px;
  }

  .colors-actions button {
    border: 1px solid #e3e7ef;
    border-radius: 6px;
    background: white;
    padding: 4px 8px;
    font-size: 11px;
    cursor: pointer;
  }

  .colors-actions button:hover {
    background: #eeeafb;
    color: #514095;
  }

  .colors-empty {
    text-align: center;
    padding: 35px !important;
    color: #778298;
  }

  .colors-error {
    color: #b91c1c;
    background: #fef2f2;
    border-radius: 7px;
    padding: 10px;
    font-size: 12px;
  }

  .colors-notice {
    color: #166534;
    background: #ecfdf5;
    border-radius: 7px;
    padding: 10px;
    font-size: 12px;
  }

  .colors-modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15,23,42,0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 1000;
  }

  .colors-modal {
    background: white;
    border-radius: 14px;
    padding: 24px;
    width: 100%;
    max-width: 480px;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: 0 15px 50px rgba(15,23,42,0.2);
  }

  .colors-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 18px;
  }

  .colors-modal-header h3 {
    margin: 0;
    font-size: 18px;
  }

  .colors-close-button {
    border: 0;
    background: #f1f3f8;
    border-radius: 6px;
    width: 30px;
    height: 30px;
    font-size: 20px;
    cursor: pointer;
  }

  .colors-modal form {
    display: flex;
    flex-direction: column;
    gap: 13px;
  }

  .colors-modal label {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 11px;
    font-weight: 600;
    color: #526079;
  }

  .colors-modal input {
    padding: 9px 10px;
    border: 1px solid #dbe0eb;
    border-radius: 7px;
    font-size: 12px;
  }

  .colors-modal .colors-checkbox-label {
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }

  .colors-modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 10px;
    padding-top: 14px;
    border-top: 1px solid #e3e7ef;
  }

  .colors-page button:focus-visible,
  .colors-page input:focus-visible {
    outline: 2px solid #6752b8;
    outline-offset: 2px;
  }

  @media (max-width: 600px) {
    .colors-page {
      padding: 8px;
    }

    .colors-panel {
      padding: 12px;
    }

    .colors-summary {
      grid-template-columns: repeat(2, 1fr);
    }
  }
`;
