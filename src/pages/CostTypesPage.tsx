import { useState } from "react";

import type {
  CostType,
  CostingType,
  UomType
} from "../models/CostType";

import {
  COSTING_TYPES,
  UOM_TYPES,
  getCostTypes,
  createCostType,
  updateCostType,
  toggleCostTypeActive
} from "../repositories/costTypeRepository";

import type {
  CostTypeInput
} from "../repositories/costTypeRepository";

const emptyForm: CostTypeInput = {
  costing_type: "RAW_MATERIAL",
  category: "",
  description: "",
  specification: null,
  supplier: null,
  uom: "KG",
  breakdown_code: "",
  active: true
};

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Ocorreu um erro inesperado.";
}

export default function CostTypesPage() {
  const [items, setItems] = useState<CostType[]>(
    () => getCostTypes()
  );

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [form, setForm] =
    useState<CostTypeInput>({ ...emptyForm });

  const [error, setError] = useState("");

  function refresh() {
    setItems(getCostTypes());
  }

  function openNew() {
    setForm({ ...emptyForm });
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  function openEdit(item: CostType) {
    setForm({
      costing_type: item.costing_type,
      category: item.category,
      description: item.description,
      specification: item.specification,
      supplier: item.supplier,
      uom: item.uom,
      breakdown_code: item.breakdown_code,
      active: item.active
    });

    setEditingId(item.id);
    setError("");
    setShowForm(true);
  }

  function save(event: React.FormEvent) {
    event.preventDefault();

    try {
      if (editingId) {
        // Temporário: não há COST_ITEMS persistidos.
        // Substituir pela verificação real antes de
        // permitir edição de estruturas utilizadas.
        updateCostType(editingId, form, false);
      } else {
        createCostType(form);
      }

      refresh();
      setShowForm(false);
      setEditingId(null);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function toggle(item: CostType) {
    const action = item.active
      ? "desativar"
      : "reativar";

    if (
      !window.confirm(
        `Deseja ${action} esta estrutura?`
      )
    ) {
      return;
    }

    try {
      toggleCostTypeActive(item.id);
      refresh();
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const filtered = items.filter(item => {
    const text = [
      item.costing_type,
      item.category,
      item.description,
      item.specification ?? "",
      item.supplier ?? "",
      item.breakdown_code
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = text.includes(
      search.toLowerCase()
    );

    const matchesType =
      filter === "ALL" ||
      item.costing_type === filter;

    return matchesSearch && matchesType;
  });

  return (
    <section className="cost-types-page">
      <div className="ct-header">
        <div>
          <h3>Estruturas de custo</h3>
          <p>
            Gerenciamento do catálogo de breakdown.
          </p>
        </div>

        <button
          className="ct-primary"
          onClick={openNew}
          type="button"
        >
          + Nova estrutura
        </button>
      </div>

      <div className="ct-summary">
        <div>
          <strong>{items.length}</strong>
          <span>Total</span>
        </div>

        <div>
          <strong>
            {items.filter(x => x.active).length}
          </strong>
          <span>Ativas</span>
        </div>

        <div>
          <strong>
            {items.filter(x => !x.active).length}
          </strong>
          <span>Inativas</span>
        </div>
      </div>

      <div className="ct-filters">
        <input
          type="search"
          placeholder="Pesquisar estruturas..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <select
          value={filter}
          onChange={e => setFilter(e.target.value)}
          aria-label="Filtrar por tipo de custo"
        >
          <option value="ALL">Todos os tipos</option>

          {COSTING_TYPES.map(type => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {error && !showForm && (
        <p role="alert" className="ct-error">
          {error}
        </p>
      )}

      <div className="ct-table-wrapper">
        <table className="ct-table">
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Categoria</th>
              <th>Descrição</th>
              <th>Especificação</th>
              <th>Fornecedor</th>
              <th>UOM</th>
              <th>Breakdown</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map(item => (
              <tr key={item.id}>
                <td>{item.costing_type}</td>
                <td>{item.category}</td>
                <td>{item.description}</td>
                <td>{item.specification || "-"}</td>
                <td>{item.supplier || "-"}</td>
                <td>{item.uom}</td>
                <td>{item.breakdown_code || "-"}</td>

                <td>
                  <span
                    className={
                      item.active
                        ? "ct-status active"
                        : "ct-status inactive"
                    }
                  >
                    {item.active ? "Ativa" : "Inativa"}
                  </span>
                </td>

                <td>
                  <div className="ct-actions">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                    >
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={() => toggle(item)}
                    >
                      {item.active
                        ? "Desativar"
                        : "Reativar"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="ct-empty">
                  Nenhuma estrutura encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="ct-overlay">
          <div
            className="ct-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ct-form-title"
          >
            <h3 id="ct-form-title">
              {editingId
                ? "Editar estrutura"
                : "Nova estrutura"}
            </h3>

            <form onSubmit={save}>
              <label>
                Tipo de custo
                <select
                  value={form.costing_type}
                  onChange={e =>
                    setForm({
                      ...form,
                      costing_type:
                        e.target.value as CostingType
                    })
                  }
                >
                  {COSTING_TYPES.map(type => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Categoria *
                <input
                  required
                  value={form.category}
                  onChange={e =>
                    setForm({
                      ...form,
                      category: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Descrição *
                <input
                  required
                  value={form.description}
                  onChange={e =>
                    setForm({
                      ...form,
                      description: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Especificação
                <input
                  value={form.specification ?? ""}
                  onChange={e =>
                    setForm({
                      ...form,
                      specification: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Fornecedor
                <input
                  value={form.supplier ?? ""}
                  onChange={e =>
                    setForm({
                      ...form,
                      supplier: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Unidade de medida
                <select
                  value={form.uom}
                  onChange={e =>
                    setForm({
                      ...form,
                      uom: e.target.value as UomType
                    })
                  }
                >
                  {UOM_TYPES.map(uom => (
                    <option key={uom} value={uom}>
                      {uom}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Código de breakdown
                <input
                  value={form.breakdown_code}
                  onChange={e =>
                    setForm({
                      ...form,
                      breakdown_code: e.target.value
                    })
                  }
                />
              </label>

              <label className="ct-checkbox">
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
                Estrutura ativa
              </label>

              {error && (
                <p role="alert" className="ct-error">
                  {error}
                </p>
              )}

              <div className="ct-modal-actions">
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
                  className="ct-primary"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{styles}</style>
    </section>
  );
}

const styles = `
  .cost-types-page {
    width: 100%;
  }

  .ct-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    margin-bottom: 24px;
  }

  .ct-header h3 {
    margin: 0 0 6px;
    font-size: 22px;
  }

  .ct-header p {
    margin: 0;
    color: #64748b;
  }

  .ct-primary {
    background: #2563eb;
    color: white;
    border: 0;
    border-radius: 8px;
    padding: 11px 18px;
    cursor: pointer;
  }

  .ct-summary {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
    margin-bottom: 24px;
  }

  .ct-summary > div {
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 20px;
  }

  .ct-summary strong {
    display: block;
    font-size: 28px;
  }

  .ct-summary span {
    font-size: 13px;
    color: #64748b;
  }

  .ct-filters {
    display: flex;
    gap: 12px;
    margin-bottom: 20px;
  }

  .ct-filters input,
  .ct-filters select {
    padding: 11px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
  }

  .ct-filters input {
    flex: 1;
  }

  .ct-table-wrapper {
    overflow-x: auto;
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
  }

  .ct-table {
    width: 100%;
    border-collapse: collapse;
    min-width: 1050px;
  }

  .ct-table th,
  .ct-table td {
    padding: 13px;
    text-align: left;
    border-bottom: 1px solid #e2e8f0;
    font-size: 12px;
  }

  .ct-table th {
    background: #f8fafc;
    color: #64748b;
  }

  .ct-actions {
    display: flex;
    gap: 6px;
  }

  .ct-actions button {
    padding: 7px 10px;
    background: white;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    cursor: pointer;
  }

  .ct-status {
    padding: 5px 9px;
    border-radius: 12px;
    font-weight: 600;
  }

  .ct-status.active {
    background: #dcfce7;
    color: #166534;
  }

  .ct-status.inactive {
    background: #fee2e2;
    color: #991b1b;
  }

  .ct-empty {
    text-align: center !important;
    padding: 30px !important;
  }

  .ct-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15,23,42,0.6);
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 16px;
    z-index: 1000;
  }

  .ct-modal {
    background: white;
    border-radius: 14px;
    padding: 28px;
    width: 100%;
    max-width: 520px;
    max-height: 90vh;
    overflow-y: auto;
  }

  .ct-modal form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .ct-modal label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
  }

  .ct-modal input,
  .ct-modal select {
    padding: 10px;
    border: 1px solid #cbd5e1;
    border-radius: 7px;
  }

  .ct-modal .ct-checkbox {
    flex-direction: row;
    align-items: center;
  }

  .ct-modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 16px;
  }

  .ct-modal-actions button {
    padding: 10px 16px;
    border-radius: 7px;
    cursor: pointer;
  }

  .ct-error {
    color: #b91c1c;
    font-size: 13px;
  }

  @media (max-width: 600px) {
    .ct-header,
    .ct-filters {
      flex-direction: column;
      align-items: stretch;
    }

    .ct-summary {
      grid-template-columns: 1fr;
    }
  }
`;
