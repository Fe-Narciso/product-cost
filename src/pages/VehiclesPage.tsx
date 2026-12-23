import { useState } from "react";

import type { Vehicle } from "../models/Cars";
import type { BomItem } from "../models/BomItem";

import { getParts } from "../repositories/partRepository";

import {
  createVehicle,
  getVehicles,
  toggleVehicleActive,
  updateVehicle
} from "../repositories/carRepository";

import {
  createBomItem,
  deleteBomItem,
  getBomItems,
  updateBomItem,
  diagnoseBomHierarchy
} from "../repositories/bomRepository";

import type {
  BomInput,
  BomDiagnostic
} from "../repositories/bomRepository";

const emptyVehicle = {
  model: "",
  type: "",
  version: "",
  active: true
};

function calculateSource(
  sec: string,
  itemSfx: string,
  tree: string
): string {
  return [sec, itemSfx, tree]
    .map(x => x.trim())
    .join("|");
}

function emptyBom(
  vehicle_id: string,
  parent?: BomItem
): BomInput {
  const sec = parent?.sec ?? "";
  const item_sfx = parent?.item_sfx ?? "";

  return {
    vehicle_id,

    parent_id: parent?.id ?? null,
    level: parent ? parent.level + 1 : 1,

    tree: "",
    source_id: calculateSource(sec, item_sfx, ""),

    l1_part_number: parent?.l1_part_number ?? "",

    sec,
    item_sfx,

    part_id: "",
    part_number: "",
    part_name: "",
    basic_part_number: "",
    slim: "",

    gr: null,
    sgr: null,
    loc1: null,
    loc2: null,
    loc3: null,

    begin_date: "",
    end_date: null,

    share: null,
    color_indicator: null,
    weight_kg: null,

    quantity: 1
  };
}

const fieldStyle: React.CSSProperties = {
  padding: "9px",
  border: "1px solid #cbd5e1",
  borderRadius: 7,
  width: "100%",
  minWidth: 0
};

const panelStyle: React.CSSProperties = {
  background: "white",
  border: "1px solid #e2e8f0",
  borderRadius: 14,
  padding: 20,
  marginBottom: 18
};

function text(value: string | null): string {
  return value ?? "";
}

function optional(value: string): string | null {
  return value.trim() || null;
}

function numeric(
  value: string,
  nullable = false
): number | null {
  if (nullable && !value.trim()) return null;

  return Number(value);
}

export default function VehiclesPage() {
  const [parts] = useState(getParts);

  const [vehicles, setVehicles] =
    useState<Vehicle[]>(getVehicles);

  const [items, setItems] =
    useState<BomItem[]>(getBomItems);

  const [selected, setSelected] = useState("");

  const [vehicleForm, setVehicleForm] =
    useState(emptyVehicle);

  const [editingVehicle, setEditingVehicle] =
    useState<string | null>(null);

  const [bomForm, setBomForm] =
    useState<BomInput | null>(null);

  const [editingBom, setEditingBom] =
    useState<string | null>(null);

  const [filter, setFilter] = useState("");

  const [collapsed, setCollapsed] =
    useState<Set<string>>(new Set());

  const [diagnostics, setDiagnostics] =
    useState<BomDiagnostic[]>([]);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function refresh() {
    setVehicles(getVehicles());
    setItems(getBomItems());
  }

  function run(action: () => void) {
    try {
      setError("");
      setNotice("");

      action();
      refresh();

      setDiagnostics([]);

      setNotice(
        "Alterações salvas neste navegador."
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Erro inesperado."
      );
    }
  }

  const vehicleItems = items.filter(
    x => x.vehicle_id === selected
  );

  const selectedVehicle = vehicles.find(
    x => x.id === selected
  );

  function saveVehicle(e: React.FormEvent) {
    e.preventDefault();

    run(() => {
      const saved = editingVehicle
        ? updateVehicle(editingVehicle, vehicleForm)
        : createVehicle(vehicleForm);

      setSelected(saved.id);
      setEditingVehicle(null);
      setVehicleForm(emptyVehicle);
    });
  }

  function saveBom(e: React.FormEvent) {
    e.preventDefault();

    if (!bomForm) return;

    run(() => {
      if (editingBom) {
        updateBomItem(editingBom, bomForm);
      } else {
        createBomItem(bomForm);
      }

      setBomForm(null);
      setEditingBom(null);
    });
  }

  function deriveBom(
    input: BomInput
  ): BomInput {
    const parent = input.parent_id
      ? vehicleItems.find(
          x => x.id === input.parent_id
        )
      : null;

    const tree = parent
      ? input.slim.trim()
        ? `${parent.tree};${input.slim.trim()}`
        : ""
      : input.tree;

    const sec = parent
      ? parent.sec
      : input.sec;

    const item_sfx = parent
      ? parent.item_sfx
      : input.item_sfx;

    return {
      ...input,

      level: parent ? parent.level + 1 : 1,

      tree,
      sec,
      item_sfx,

      l1_part_number: parent
        ? parent.l1_part_number
        : input.l1_part_number,

      source_id: calculateSource(
        sec,
        item_sfx,
        tree
      )
    };
  }

  function setBom<K extends keyof BomInput>(
    key: K,
    value: BomInput[K]
  ) {
    setBomForm(prev => {
      if (!prev) return prev;

      return deriveBom({
        ...prev,
        [key]: value
      });
    });
  }

  function selectPart(id: string) {
    const part = parts.find(
      p => p.id === id
    );

    setBomForm(prev => {
      if (!prev) return prev;

      return deriveBom({
        ...prev,

        part_id: part?.id ?? "",
        part_number: part?.part_number ?? "",
        part_name: part?.part_name ?? "",

        slim: part?.slim ?? "",

        basic_part_number:
          part?.part_number ?? ""
      });
    });
  }

  function selectParent(id: string) {
    const parent = vehicleItems.find(
      x => x.id === id
    );

    setBomForm(prev => {
      if (!prev) return prev;

      return deriveBom({
        ...prev,

        parent_id: parent?.id ?? null,

        tree: parent ? "" : prev.tree
      });
    });
  }

  function openNewRoot() {
    setEditingBom(null);
    setBomForm(emptyBom(selected));
  }

  function openNewChild(parent: BomItem) {
    setEditingBom(null);

    setBomForm(
      deriveBom(emptyBom(selected, parent))
    );
  }

  function openEdit(item: BomItem) {
    const { id, ...rest } = item;

    void id;

    setEditingBom(item.id);
    setBomForm(rest);
  }

  function inspectHierarchy() {
    try {
      setError("");

      const result = diagnoseBomHierarchy(
        selected
      );

      setDiagnostics(result);

      setNotice(
        result.length === 0
          ? "Nenhuma inconsistência estrutural identificada."
          : `${result.length} inconsistência(s) identificada(s).`
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Erro ao verificar hierarquia."
      );
    }
  }

  const byId = new Map(
    vehicleItems.map(x => [x.id, x])
  );

  function ancestorsVisible(
    item: BomItem
  ): boolean {
    let current = item;

    const visited = new Set<string>();

    while (current.parent_id) {
      const parentId = current.parent_id;

      if (visited.has(parentId)) {
        return false;
      }

      visited.add(parentId);

      if (collapsed.has(parentId)) {
        return false;
      }

      const parent = byId.get(parentId);

      if (!parent) {
        return true;
      }

      current = parent;
    }

    return true;
  }

  const search = filter
    .trim()
    .toLowerCase();

  const matching = new Set<string>();

  for (const item of vehicleItems) {
    const matches =
      !search ||
      [
        item.tree,
        item.part_number,
        item.part_name,
        item.source_id,
        item.sec,
        item.item_sfx
      ].some(value =>
        value.toLowerCase().includes(search)
      );

    if (!matches) continue;

    matching.add(item.id);

    let parent = item.parent_id;

    const visited = new Set<string>();

    while (parent && !visited.has(parent)) {
      matching.add(parent);
      visited.add(parent);

      parent =
        byId.get(parent)?.parent_id ?? null;
    }
  }

  const visible = [...vehicleItems]
    .filter(item =>
      matching.has(item.id) &&
      (search || ancestorsVisible(item))
    )
    .sort((a, b) =>
      a.tree.localeCompare(
        b.tree,
        undefined,
        { numeric: true }
      ) || a.level - b.level
    );

  const hasParent = Boolean(
    bomForm?.parent_id
  );

  return (
    <div>
      <section style={panelStyle}>
        <h3>Veículos</h3>

        <form
          onSubmit={saveVehicle}
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit,minmax(160px,1fr))",
            gap: 10,
            alignItems: "end"
          }}
        >
          {(["model", "type", "version"] as const)
            .map(k => (
              <label key={k}>
                {{
                  model: "Modelo",
                  type: "Tipo",
                  version: "Versão"
                }[k]}

                <input
                  style={fieldStyle}
                  required
                  value={vehicleForm[k]}
                  onChange={e =>
                    setVehicleForm(p => ({
                      ...p,
                      [k]: e.target.value
                    }))
                  }
                />
              </label>
            ))}

          <label>
            <input
              type="checkbox"
              checked={vehicleForm.active}
              onChange={e =>
                setVehicleForm(p => ({
                  ...p,
                  active: e.target.checked
                }))
              }
            />
            {" "}Ativo
          </label>

          <button type="submit">
            {editingVehicle
              ? "Salvar veículo"
              : "Cadastrar veículo"}
          </button>

          {editingVehicle && (
            <button
              type="button"
              onClick={() => {
                setEditingVehicle(null);
                setVehicleForm(emptyVehicle);
              }}
            >
              Cancelar
            </button>
          )}
        </form>

        <div
          style={{
            overflowX: "auto",
            marginTop: 18
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse"
            }}
          >
            <thead>
              <tr>
                <th>Modelo</th>
                <th>Tipo</th>
                <th>Versão</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>

            <tbody>
              {vehicles.map(v => (
                <tr
                  key={v.id}
                  style={{
                    background:
                      selected === v.id
                        ? "#eff6ff"
                        : "transparent"
                  }}
                >
                  <td>{v.model}</td>
                  <td>{v.type}</td>
                  <td>{v.version}</td>

                  <td>
                    {v.active ? "Ativo" : "Inativo"}
                  </td>

                  <td>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(v.id);
                        setBomForm(null);
                        setDiagnostics([]);
                        setCollapsed(new Set());
                      }}
                    >
                      Abrir BOM
                    </button>

                    {" "}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingVehicle(v.id);

                        setVehicleForm({
                          model: v.model,
                          type: v.type,
                          version: v.version,
                          active: v.active
                        });
                      }}
                    >
                      Editar
                    </button>

                    {" "}

                    <button
                      type="button"
                      onClick={() =>
                        run(() =>
                          toggleVehicleActive(v.id)
                        )
                      }
                    >
                      {v.active
                        ? "Desativar"
                        : "Ativar"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {selectedVehicle && (
        <section style={panelStyle}>
          <h3>
            BOM: {selectedVehicle.model}
            {" / "}
            {selectedVehicle.version}
          </h3>

          <p style={{ color: "#64748b" }}>
            Quantidades já aplicadas ao veículo.
            TREE é a posição física; não define
            fornecimento ou cobertura de custo.
          </p>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginBottom: 12
            }}
          >
            <input
              aria-label="Pesquisar BOM"
              placeholder="Pesquisar TREE, peça, descrição ou origem"
              value={filter}
              onChange={e =>
                setFilter(e.target.value)
              }
              style={{
                ...fieldStyle,
                maxWidth: 400
              }}
            />

            <button
              type="button"
              onClick={openNewRoot}
            >
              Nova ocorrência raiz
            </button>

            <button
              type="button"
              onClick={() =>
                setCollapsed(new Set())
              }
            >
              Expandir tudo
            </button>

            <button
              type="button"
              onClick={inspectHierarchy}
            >
              Verificar hierarquia
            </button>
          </div>

          {diagnostics.length > 0 && (
            <div
              style={{
                padding: 12,
                background: "#fff7ed",
                border: "1px solid #fdba74",
                borderRadius: 8,
                marginBottom: 12
              }}
            >
              <strong>
                Inconsistências encontradas
              </strong>

              <ul>
                {diagnostics.map(d => (
                  <li key={d.id}>
                    <strong>{d.tree}</strong>
                    {" - "}
                    {d.issue}

                    {d.suggestedParentId && (
                      <>
                        {" "}
                        Pai sugerido:
                        {" "}
                        {
                          byId.get(
                            d.suggestedParentId
                          )?.tree
                        }
                      </>
                    )}
                  </li>
                ))}
              </ul>

              <p>
                A verificação não altera os dados.
                Utilize Editar para corrigir os
                vínculos identificados.
              </p>
            </div>
          )}

          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 13
              }}
            >
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>
                    TREE / Peça
                  </th>

                  <th>Quantidade aplicada</th>
                  <th>SHARE (%)</th>
                  <th>SEC / ITEM_SFX</th>
                  <th>Ações</th>
                </tr>
              </thead>

              <tbody>
                {visible.map(item => {
                  const children =
                    vehicleItems.some(
                      x => x.parent_id === item.id
                    );

                  return (
                    <tr
                      key={item.id}
                      style={{
                        borderTop:
                          "1px solid #e2e8f0"
                      }}
                    >
                      <td
                        style={{
                          padding: "10px 4px",
                          paddingLeft:
                            Math.min(
                              item.level - 1,
                              12
                            ) * 18 + 4
                        }}
                      >
                        {children && (
                          <button
                            type="button"
                            aria-label={
                              collapsed.has(item.id)
                                ? "Expandir"
                                : "Recolher"
                            }
                            onClick={() =>
                              setCollapsed(prev => {
                                const next =
                                  new Set(prev);

                                if (next.has(item.id)) {
                                  next.delete(item.id);
                                } else {
                                  next.add(item.id);
                                }

                                return next;
                              })
                            }
                          >
                            {collapsed.has(item.id)
                              ? "+"
                              : "−"}
                          </button>
                        )}

                        {" "}

                        <strong>
                          {item.tree}
                        </strong>

                        {" · "}
                        {item.part_number}

                        <br />

                        <span
                          style={{
                            color: "#64748b"
                          }}
                        >
                          {item.part_name}
                        </span>
                      </td>

                      <td
                        style={{
                          textAlign: "center"
                        }}
                      >
                        {item.quantity}
                      </td>

                      <td
                        style={{
                          textAlign: "center"
                        }}
                      >
                        {item.share ?? "-"}
                      </td>

                      <td
                        style={{
                          textAlign: "center"
                        }}
                      >
                        {item.sec}
                        {" / "}
                        {item.item_sfx}
                      </td>

                      <td
                        style={{
                          whiteSpace: "nowrap"
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            openNewChild(item)
                          }
                        >
                          + Filho
                        </button>

                        {" "}

                        <button
                          type="button"
                          onClick={() =>
                            openEdit(item)
                          }
                        >
                          Editar
                        </button>

                        {" "}

                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                "Excluir esta ocorrência?"
                              )
                            ) {
                              run(() =>
                                deleteBomItem(item.id)
                              );
                            }
                          }}
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {vehicleItems.length === 0 && (
            <p>
              Nenhuma ocorrência cadastrada.
            </p>
          )}
        </section>
      )}

      {bomForm && (
        <section style={panelStyle}>
          <h3>
            {editingBom
              ? "Editar ocorrência"
              : "Nova ocorrência"}
          </h3>

          <form
            onSubmit={saveBom}
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(190px,1fr))",
              gap: 12
            }}
          >
            <label>
              Peça pai

              <select
                style={fieldStyle}
                value={bomForm.parent_id ?? ""}
                onChange={e =>
                  selectParent(e.target.value)
                }
              >
                <option value="">
                  Raiz (nível 1)
                </option>

                {vehicleItems
                  .filter(
                    x => x.id !== editingBom
                  )
                  .map(x => (
                    <option
                      key={x.id}
                      value={x.id}
                    >
                      {x.tree}
                      {" · "}
                      {x.part_number}
                    </option>
                  ))}
              </select>
            </label>

            <label>
              Peça cadastrada *

              <select
                required
                style={fieldStyle}
                value={bomForm.part_id}
                onChange={e =>
                  selectPart(e.target.value)
                }
              >
                <option value="">
                  Selecione uma peça
                </option>

                {parts.map(part => (
                  <option
                    key={part.id}
                    value={part.id}
                  >
                    {part.part_number}
                    {" · "}
                    {part.part_name}
                    {" · "}
                    {part.color_code}
                  </option>
                ))}
              </select>
            </label>

            <label>
              SOURCE_ID (automático)

              <input
                style={fieldStyle}
                readOnly
                value={bomForm.source_id}
              />
            </label>

            <label>
              PART_ID (automático)

              <input
                style={fieldStyle}
                readOnly
                value={bomForm.part_id}
              />
            </label>

            <label>
              PART_NUMBER (automático)

              <input
                style={fieldStyle}
                readOnly
                value={bomForm.part_number}
              />
            </label>

            <label>
              PART_NAME (automático)

              <input
                style={fieldStyle}
                readOnly
                value={bomForm.part_name}
              />
            </label>

            <label>
              SLIM (automático)

              <input
                style={fieldStyle}
                readOnly
                value={bomForm.slim}
              />
            </label>

            <label>
              TREE {hasParent
                ? "(automático)"
                : "*"}

              <input
                style={fieldStyle}
                required
                readOnly={hasParent}
                value={bomForm.tree}
                onChange={e =>
                  setBom(
                    "tree",
                    e.target.value
                  )
                }
              />
            </label>

            <label>
              SEC {hasParent
                ? "(herdado)"
                : ""}

              <input
                style={fieldStyle}
                readOnly={hasParent}
                value={bomForm.sec}
                onChange={e =>
                  setBom(
                    "sec",
                    e.target.value
                  )
                }
              />
            </label>

            <label>
              ITEM_SFX {hasParent
                ? "(herdado)"
                : ""}

              <input
                style={fieldStyle}
                readOnly={hasParent}
                value={bomForm.item_sfx}
                onChange={e =>
                  setBom(
                    "item_sfx",
                    e.target.value
                  )
                }
              />
            </label>

            {([
              "l1_part_number",
              "basic_part_number",
              "gr",
              "sgr",
              "loc1",
              "loc2",
              "loc3",
              "color_indicator"
            ] as const).map(k => (
              <label key={k}>
                {k.toUpperCase()}

                <input
                  style={fieldStyle}
                  readOnly={
                    k === "l1_part_number" &&
                    hasParent
                  }
                  value={text(bomForm[k])}
                  onChange={e =>
                    setBom(
                      k,
                      (
                        [
                          "gr",
                          "sgr",
                          "loc1",
                          "loc2",
                          "loc3",
                          "color_indicator"
                        ].includes(k)
                          ? optional(e.target.value)
                          : e.target.value
                      ) as never
                    )
                  }
                />
              </label>
            ))}

            <label>
              Quantidade aplicada *

              <input
                style={fieldStyle}
                type="number"
                min="0.000001"
                step="any"
                required
                value={bomForm.quantity}
                onChange={e =>
                  setBom(
                    "quantity",
                    Number(e.target.value)
                  )
                }
              />
            </label>

            <label>
              SHARE (%)

              <input
                style={fieldStyle}
                type="number"
                min="0"
                max="100"
                step="any"
                value={bomForm.share ?? ""}
                onChange={e =>
                  setBom(
                    "share",
                    numeric(
                      e.target.value,
                      true
                    )
                  )
                }
              />
            </label>

            <label>
              Peso (kg)

              <input
                style={fieldStyle}
                type="number"
                min="0"
                step="any"
                value={
                  bomForm.weight_kg ?? ""
                }
                onChange={e =>
                  setBom(
                    "weight_kg",
                    numeric(
                      e.target.value,
                      true
                    )
                  )
                }
              />
            </label>

            <label>
              Início de vigência

              <input
                style={fieldStyle}
                type="date"
                value={bomForm.begin_date}
                onChange={e =>
                  setBom(
                    "begin_date",
                    e.target.value
                  )
                }
              />
            </label>

            <label>
              Fim de vigência

              <input
                style={fieldStyle}
                type="date"
                value={
                  bomForm.end_date ?? ""
                }
                onChange={e =>
                  setBom(
                    "end_date",
                    optional(e.target.value)
                  )
                }
              />
            </label>

            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "end"
              }}
            >
              <button type="submit">
                Salvar ocorrência
              </button>

              <button
                type="button"
                onClick={() => {
                  setBomForm(null);
                  setEditingBom(null);
                }}
              >
                Cancelar
              </button>
            </div>
          </form>

          <p
            style={{
              fontSize: 12,
              color: "#64748b"
            }}
          >
            Filhos herdam SEC e ITEM_SFX.
            TREE é calculada a partir da TREE
            do pai e do SLIM da peça.
            SOURCE_ID utiliza provisoriamente
            SEC|ITEM_SFX|TREE.
          </p>
        </section>
      )}

      {error && (
        <p
          role="alert"
          style={{
            color: "#b91c1c"
          }}
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          style={{
            color: "#166534"
          }}
        >
          {notice}
        </p>
      )}
    </div>
  );
}
