import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";

import type { Vehicle } from "../models/Cars";
import type { BomItem } from "../models/BomItem";
import { getColors } from "../repositories/colorRepository";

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
  color_code: "",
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

const colors = {
  primary: "#6752b8",
  primaryDark: "#514095",
  primaryLight: "#eeeafb",
  background: "#f5f6fb",
  white: "#ffffff",
  border: "#e3e7ef",
  text: "#27324b",
  muted: "#778298",
  soft: "#f8f9fc",
  danger: "#b91c1c"
};

const panelStyle: CSSProperties = {
  background: colors.white,
  border: `1px solid ${colors.border}`,
  borderRadius: 12,
  padding: 18,
  marginBottom: 16,
  boxShadow: "0 2px 10px rgba(30,40,80,0.035)"
};

const fieldStyle: CSSProperties = {
  padding: "8px 10px",
  border: "1px solid #dbe0eb",
  borderRadius: 7,
  width: "100%",
  minWidth: 0,
  fontSize: 12,
  boxSizing: "border-box",
  background: "#fff",
  color: colors.text
};

const buttonStyle: CSSProperties = {
  border: `1px solid ${colors.border}`,
  background: "#fff",
  color: colors.text,
  padding: "7px 11px",
  borderRadius: 7,
  fontSize: 12,
  fontWeight: 500,
  cursor: "pointer",
  whiteSpace: "nowrap"
};

const primaryButton: CSSProperties = {
  ...buttonStyle,
  background: colors.primary,
  borderColor: colors.primary,
  color: "#fff"
};

const smallButton: CSSProperties = {
  ...buttonStyle,
  padding: "4px 7px",
  fontSize: 11
};

const automaticStyle: CSSProperties = {
  ...fieldStyle,
  background: "#f1f3f8",
  color: "#64748b"
};

const labelStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 5,
  fontSize: 11,
  fontWeight: 600,
  color: "#526079"
};

const tableHeadStyle: CSSProperties = {
  padding: "10px 9px",
  fontSize: 11,
  textAlign: "left",
  color: "#64748b",
  background: "#f8f9fc",
  borderBottom: "1px solid #e3e7ef",
  whiteSpace: "nowrap",
  position: "sticky",
  top: 0,
  zIndex: 2
};

const tableCellStyle: CSSProperties = {
  padding: "6px 9px",
  fontSize: 12,
  borderBottom: "1px solid #edf0f5",
  verticalAlign: "middle",
  height: 34
};

function groupKey(sec: string, itemSfx?: string): string {
  return itemSfx === undefined
    ? JSON.stringify(["SEC", sec])
    : JSON.stringify(["SFX", sec, itemSfx]);
}

function compareItems(a: BomItem, b: BomItem): number {
  return (
    a.tree.localeCompare(b.tree, undefined, { numeric: true }) ||
    a.part_number.localeCompare(b.part_number) ||
    a.id.localeCompare(b.id)
  );
}

export default function VehiclesPage() {
  const [parts] = useState(getParts);
  const [availableColors, setAvailableColors] = useState(getColors);
  const [vehicles, setVehicles] = useState<Vehicle[]>(getVehicles);
  const [items, setItems] = useState<BomItem[]>(getBomItems);

  const [selected, setSelected] = useState("");

  const [vehicleForm, setVehicleForm] = useState(emptyVehicle);
  const [editingVehicle, setEditingVehicle] =
    useState<string | null>(null);

  const [bomForm, setBomForm] = useState<BomInput | null>(null);
  const [editingBom, setEditingBom] =
    useState<string | null>(null);

  const [filter, setFilter] = useState("");

  const [collapsedPieces, setCollapsedPieces] =
    useState<Set<string>>(new Set());

  const [collapsedGroups, setCollapsedGroups] =
    useState<Set<string>>(new Set());

  const [diagnostics, setDiagnostics] =
    useState<BomDiagnostic[]>([]);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

function refresh() {
  setVehicles(getVehicles());
  setItems(getBomItems());
  setAvailableColors(getColors());
}


  function run(action: () => void) {
    try {
      setError("");
      setNotice("");

      action();
      refresh();

      setDiagnostics([]);
      setNotice("Alterações salvas neste navegador.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Erro inesperado."
      );
    }
  }

  const vehicleItems = items.filter(
    x => x.vehicle_id === selected
  );

  const selectedVehicle = vehicles.find(
    x => x.id === selected
  );

  const byId = new Map(
    vehicleItems.map(x => [x.id, x])
  );

  function saveVehicle(e: FormEvent) {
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

  function saveBom(e: FormEvent) {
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

  function deriveBom(input: BomInput): BomInput {
    const parent = input.parent_id
      ? vehicleItems.find(x => x.id === input.parent_id)
      : null;

    const slim = input.slim.trim();
    const partNumber = input.part_number.trim();

    const tree = slim
      ? parent
        ? `${parent.tree};${slim}`
        : slim
      : "";

    const sec = parent ? parent.sec : input.sec;
    const item_sfx = parent
      ? parent.item_sfx
      : input.item_sfx;

    const l1_part_number = parent
      ? parent.l1_part_number
      : partNumber;

    return {
      ...input,
      level: parent ? parent.level + 1 : 1,
      tree,
      sec,
      item_sfx,
      l1_part_number,
      source_id: calculateSource(sec, item_sfx, tree)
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
    const part = parts.find(p => p.id === id);

    setBomForm(prev => {
      if (!prev) return prev;

      const parent = prev.parent_id
        ? vehicleItems.find(x => x.id === prev.parent_id)
        : null;

      const partNumber = part?.part_number?.trim() ?? "";
      const slim = part?.slim?.trim() ?? "";

      const tree = parent
        ? slim
          ? `${parent.tree};${slim}`
          : ""
        : slim;

      const l1PartNumber = parent
        ? parent.l1_part_number
        : partNumber;

      const sec = parent ? parent.sec : prev.sec;
      const itemSfx = parent
        ? parent.item_sfx
        : prev.item_sfx;

      return {
        ...prev,
        part_id: part?.id ?? "",
        part_number: partNumber,
        part_name: part?.part_name ?? "",
        slim,
        basic_part_number: partNumber,
        tree,
        l1_part_number: l1PartNumber,
        sec,
        item_sfx: itemSfx,
        level: parent ? parent.level + 1 : 1,
        source_id: calculateSource(sec, itemSfx, tree)
      };
    });
  }

  function selectParent(id: string) {
    const parent = vehicleItems.find(x => x.id === id);

    setBomForm(prev => {
      if (!prev) return prev;

      return deriveBom({
        ...prev,
        parent_id: parent?.id ?? null,
        tree: ""
      });
    });
  }

  function openNewRoot() {
    setEditingBom(null);
    setBomForm(emptyBom(selected));
  }

  function openNewChild(parent: BomItem) {
    setEditingBom(null);
    setBomForm(deriveBom(emptyBom(selected, parent)));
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

      const result = diagnoseBomHierarchy(selected);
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

  function togglePiece(id: string) {
    setCollapsedPieces(prev => {
      const next = new Set(prev);

      if (next.has(id)) next.delete(id);
      else next.add(id);

      return next;
    });
  }

  function toggleGroup(key: string) {
    setCollapsedGroups(prev => {
      const next = new Set(prev);

      if (next.has(key)) next.delete(key);
      else next.add(key);

      return next;
    });
  }

  // Organiza os registros por SEC e ITEM_SFX.
  const sections = new Map<
    string,
    Map<string, BomItem[]>
  >();

  for (const item of vehicleItems) {
    const sec = item.sec.trim();
    const sfx = item.item_sfx.trim();

    if (!sections.has(sec)) {
      sections.set(sec, new Map());
    }

    const subgroups = sections.get(sec)!;

    if (!subgroups.has(sfx)) {
      subgroups.set(sfx, []);
    }

    subgroups.get(sfx)!.push(item);
  }

  // Pesquisa global. Durante a pesquisa, os grupos
  // são exibidos mesmo quando estavam recolhidos.
  const search = filter.trim().toLowerCase();
  const isSearching = search.length > 0;

  const matching = new Set<string>();

  for (const item of vehicleItems) {
    const matches =
      !isSearching ||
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

    // Inclui os ancestrais para preservar o contexto.
    let parent = item.parent_id;
    const visited = new Set<string>();

    while (parent && !visited.has(parent)) {
      visited.add(parent);
      matching.add(parent);
      parent = byId.get(parent)?.parent_id ?? null;
    }
  }

  function ancestorsVisible(item: BomItem): boolean {
    if (isSearching) return true;

    let current = item;
    const visited = new Set<string>();

    while (current.parent_id) {
      const parentId = current.parent_id;

      if (visited.has(parentId)) return false;
      visited.add(parentId);

      if (collapsedPieces.has(parentId)) return false;

      const parent = byId.get(parentId);

      if (!parent) return true;

      current = parent;
    }

    return true;
  }

  // Ordenação hierárquica: pai antes dos filhos.
  function orderGroup(groupItems: BomItem[]): BomItem[] {
    const groupIds = new Set(groupItems.map(x => x.id));

    const children = new Map<string, BomItem[]>();

    for (const item of groupItems) {
      if (
        item.parent_id &&
        groupIds.has(item.parent_id)
      ) {
        const list = children.get(item.parent_id) ?? [];
        list.push(item);
        children.set(item.parent_id, list);
      }
    }

    for (const list of children.values()) {
      list.sort(compareItems);
    }

    const roots = groupItems
      .filter(x =>
        !x.parent_id || !groupIds.has(x.parent_id)
      )
      .sort(compareItems);

    const result: BomItem[] = [];
    const visited = new Set<string>();

    function visit(item: BomItem) {
      if (visited.has(item.id)) return;

      visited.add(item.id);
      result.push(item);

      for (const child of children.get(item.id) ?? []) {
        visit(child);
      }
    }

    for (const root of roots) visit(root);

    // Preserva registros com vínculos inconsistentes.
    for (const item of [...groupItems].sort(compareItems)) {
      visit(item);
    }

    return result;
  }

  const allGroupKeys: string[] = [];

  for (const [sec, subgroups] of sections) {
    allGroupKeys.push(groupKey(sec));

    for (const sfx of subgroups.keys()) {
      allGroupKeys.push(groupKey(sec, sfx));
    }
  }

  function expandAll() {
    setCollapsedPieces(new Set());
    setCollapsedGroups(new Set());
  }

  function collapseAll() {
    setCollapsedPieces(
      new Set(vehicleItems.map(x => x.id))
    );

    setCollapsedGroups(new Set(allGroupKeys));
  }

  const rootCount = vehicleItems.filter(
    x => !x.parent_id
  ).length;

  const maxLevel = vehicleItems.reduce(
    (max, item) => Math.max(max, item.level),
    0
  );

  const hasParent = Boolean(bomForm?.parent_id);

  return (
    <div
      style={{
        background: colors.background,
        padding: 14,
        borderRadius: 12,
        color: colors.text,
        fontFamily: "Arial, sans-serif",
        fontSize: 12
      }}
    >
      <style>
        {`
          .bom-table tbody tr:hover {
            background: #f8f7ff;
          }

          .bom-action:hover {
            background: #eeeafb !important;
            color: #514095 !important;
          }

          .bom-group-button:hover {
            filter: brightness(0.985);
          }

          .bom-table button:focus-visible,
          .bom-group-button:focus-visible {
            outline: 2px solid #6752b8;
            outline-offset: 2px;
          }

          .bom-table {
            border-spacing: 0;
            border-collapse: collapse;
            width: 100%;
          }
        `}
      </style>

      {/* CADASTRO DE VEÍCULOS */}

      <section style={panelStyle}>
        <h3
          style={{
            margin: "0 0 15px",
            fontSize: 16,
            color: colors.text
          }}
        >
          Veículos
        </h3>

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
          {(["model", "type", "version"] as const).map(k => (
            <label key={k} style={labelStyle}>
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

          <label style={labelStyle}>
  Cor do veículo

  <select
    style={fieldStyle}
    value={vehicleForm.color_code}
    onChange={e =>
      setVehicleForm(prev => ({
        ...prev,
        color_code: e.target.value
      }))
    }
    onFocus={() => setAvailableColors(getColors())}
  >
    <option value="">
      Sem cor
    </option>

    {availableColors
      .filter(color =>
        color.active ||
        color.color_code === vehicleForm.color_code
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
          

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6
            }}
          >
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
            Ativo
          </label>

          <button type="submit" style={primaryButton}>
            {editingVehicle
              ? "Salvar veículo"
              : "Cadastrar veículo"}
          </button>

          {editingVehicle && (
            <button
              type="button"
              style={buttonStyle}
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
            marginTop: 16
          }}
        >
          <table className="bom-table">
            <thead>
              <tr>
                {[
  "Modelo",
  "Tipo",
  "Versão",
  "Cor",
  "Status",
  "Ações"
].map(h => (
                  <th key={h} style={tableHeadStyle}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {vehicles.map(v => (
                <tr
                  key={v.id}
                  style={{
                    background:
                      selected === v.id
                        ? "#f0edfb"
                        : "white"
                  }}
                >
                  <td style={tableCellStyle}>{v.model}</td>
                  <td style={tableCellStyle}>{v.type}</td>
                  <td style={tableCellStyle}>{v.version}</td>
                  <td style={tableCellStyle}>
  {v.color_code
    ? (
      availableColors.find(
        color => color.color_code === v.color_code
      )
        ? `${v.color_code} · ${
            availableColors.find(
              color => color.color_code === v.color_code
            )?.color_name
          }`
        : v.color_code
    )
    : "-"}
</td>

                  <td style={tableCellStyle}>
                    <span
                      style={{
                        padding: "3px 7px",
                        borderRadius: 5,
                        fontSize: 10,
                        background: v.active
                          ? "#e7f6ee"
                          : "#f1f2f5",
                        color: v.active
                          ? "#23734b"
                          : "#778298"
                      }}
                    >
                      {v.active ? "Ativo" : "Inativo"}
                    </span>
                  </td>

                  <td style={tableCellStyle}>
                    <div
                      style={{
                        display: "flex",
                        gap: 5,
                        flexWrap: "wrap"
                      }}
                    >
                      <button
                        type="button"
                        style={smallButton}
                        onClick={() => {
                          setSelected(v.id);
                          setBomForm(null);
                          setEditingBom(null);
                          setDiagnostics([]);
                          setCollapsedPieces(new Set());
                          setCollapsedGroups(new Set());
                          setFilter("");
                        }}
                      >
                        Abrir BOM
                      </button>

                      <button
                        type="button"
                        style={smallButton}
                        onClick={() => {
                          setEditingVehicle(v.id);
                         setAvailableColors(getColors());

setVehicleForm({
  model: v.model,
  type: v.type,
  version: v.version,
  color_code: v.color_code ?? "",
  active: v.active
});
                        }}
                      >
                        Editar
                      </button>

                      <button
                        type="button"
                        style={smallButton}
                        onClick={() =>
                          run(() => toggleVehicleActive(v.id))
                        }
                      >
                        {v.active ? "Desativar" : "Ativar"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* BOM */}

      {selectedVehicle && (
        <section style={panelStyle}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 14
            }}
          >
            <div>
              <div
                style={{
                  color: colors.muted,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: 1,
                  marginBottom: 5
                }}
              >
                BILL OF MATERIALS
              </div>

              <h2
                style={{
                  margin: 0,
                  fontSize: 20,
                  color: colors.text
                }}
              >
                {selectedVehicle.model}
                {" / "}
                {selectedVehicle.version}
              </h2>

              <div
                style={{
                  marginTop: 5,
                  fontSize: 11,
                  color: colors.muted
                }}
              >
                Estrutura de peças aplicada ao veículo
              </div>
            </div>

            <button
              type="button"
              style={primaryButton}
              onClick={openNewRoot}
            >
              + Nova ocorrência raiz
            </button>
          </div>

          {/* INDICADORES */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(110px,1fr))",
              gap: 9,
              marginBottom: 16
            }}
          >
            {[
              ["Ocorrências", vehicleItems.length],
              ["Seções", sections.size],
              ["Raízes", rootCount],
              ["Níveis", maxLevel]
            ].map(([label, value]) => (
              <div
                key={label}
                style={{
                  background: "#f8f9fc",
                  border: "1px solid #edf0f5",
                  borderRadius: 8,
                  padding: "10px 12px"
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    color: colors.muted
                  }}
                >
                  {label}
                </div>

                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    marginTop: 3
                  }}
                >
                  {value}
                </div>
              </div>
            ))}
          </div>

          {/* BARRA DE FERRAMENTAS */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 14
            }}
          >
            <input
              aria-label="Pesquisar BOM"
              placeholder="Pesquisar PN, nome, TREE, SEC..."
              value={filter}
              onChange={e => setFilter(e.target.value)}
              style={{
                ...fieldStyle,
                flex: "1 1 240px",
                maxWidth: 440
              }}
            />

            <button
              type="button"
              style={buttonStyle}
              onClick={expandAll}
            >
              Expandir tudo
            </button>

            <button
              type="button"
              style={buttonStyle}
              onClick={collapseAll}
            >
              Recolher tudo
            </button>

            <button
              type="button"
              style={buttonStyle}
              onClick={inspectHierarchy}
            >
              Verificar hierarquia
            </button>
          </div>

          {/* DIAGNÓSTICO */}

          {diagnostics.length > 0 && (
            <div
              style={{
                background: "#fff7ed",
                border: "1px solid #fdba74",
                borderRadius: 8,
                padding: 12,
                marginBottom: 14
              }}
            >
              <strong>
                Inconsistências encontradas
              </strong>

              <ul>
                {diagnostics.map((d, index) => (
                  <li key={`${d.id}-${index}`}>
                    {d.tree}: {d.issue}

                    {d.suggestedParentId && (
                      <>
                        {" "}
                        Pai sugerido:
                        {" "}
                        {byId.get(d.suggestedParentId)?.part_number}
                      </>
                    )}
                  </li>
                ))}
              </ul>

              <p style={{ fontSize: 11 }}>
                A verificação não altera os dados.
                Utilize Editar para corrigir os vínculos.
              </p>
            </div>
          )}

          {/* LISTA AGRUPADA */}

          {[...sections.entries()]
            .sort(([a], [b]) =>
              a.localeCompare(b, undefined, { numeric: true })
            )
            .map(([sec, subgroups]) => {
              const secKey = groupKey(sec);

              const secCount = [...subgroups.values()]
                .reduce((sum, list) => sum + list.length, 0);

              const secMatches = [...subgroups.values()]
                .some(list =>
                  list.some(x => matching.has(x.id))
                );

              if (!secMatches) return null;

              const secClosed =
                !isSearching &&
                collapsedGroups.has(secKey);

              return (
                <div
                  key={secKey}
                  style={{
                    border: "1px solid #e0e4ef",
                    borderRadius: 9,
                    overflow: "hidden",
                    marginBottom: 10,
                    background: "#fff"
                  }}
                >
                  {/* CABEÇALHO SEC */}

                  <button
                    type="button"
                    className="bom-group-button"
                    aria-expanded={!secClosed}
                    onClick={() => toggleGroup(secKey)}
                    style={{
                      width: "100%",
                      border: 0,
                      cursor: "pointer",
                      background: "#eae6fb",
                      padding: "11px 13px",
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      textAlign: "left",
                      color: "#44358c",
                      fontSize: 12
                    }}
                  >
                    <span style={{ width: 14 }}>
                      {secClosed ? "▸" : "▾"}
                    </span>

                    <strong>
                      SEC {sec || "(sem SEC)"}
                    </strong>

                    <span
                      style={{
                        marginLeft: "auto",
                        fontSize: 10,
                        background: "#fff",
                        borderRadius: 12,
                        padding: "3px 9px",
                        color: "#6752b8"
                      }}
                    >
                      {secCount} peças
                    </span>
                  </button>

                  {!secClosed &&
                    [...subgroups.entries()]
                      .sort(([a], [b]) =>
                        a.localeCompare(
                          b,
                          undefined,
                          { numeric: true }
                        )
                      )
                      .map(([sfx, groupItems]) => {
                        const sfxKey = groupKey(sec, sfx);

                        const groupMatches = groupItems.some(
                          x => matching.has(x.id)
                        );

                        if (!groupMatches) return null;

                        const sfxClosed =
                          !isSearching &&
                          collapsedGroups.has(sfxKey);

                        const ordered = orderGroup(groupItems);

                        const groupIds = new Set(
                          groupItems.map(x => x.id)
                        );

                        return (
                          <div key={sfxKey}>
                            {/* CABEÇALHO ITEM_SFX */}

                            <button
                              type="button"
                              className="bom-group-button"
                              aria-expanded={!sfxClosed}
                              onClick={() => toggleGroup(sfxKey)}
                              style={{
                                width: "100%",
                                border: 0,
                                borderTop: "1px solid #e5e3f1",
                                background: "#f5f3fc",
                                padding: "9px 15px",
                                display: "flex",
                                alignItems: "center",
                                gap: 9,
                                cursor: "pointer",
                                color: "#51476e",
                                fontSize: 11,
                                textAlign: "left"
                              }}
                            >
                              <span style={{ width: 14 }}>
                                {sfxClosed ? "▸" : "▾"}
                              </span>

                              <strong>
                                ITEM_SFX {sfx || "(sem ITEM_SFX)"}
                              </strong>

                              <span
                                style={{
                                  marginLeft: "auto",
                                  color: colors.muted,
                                  fontSize: 10
                                }}
                              >
                                {groupItems.length} ocorrências
                              </span>
                            </button>

                            {!sfxClosed && (
                              <div style={{ overflowX: "auto" }}>
                                <table
                                  className="bom-table"
                                  style={{
                                    minWidth: 680,
                                    tableLayout: "fixed"
                                  }}
                                >
                                  <colgroup>
                                    <col style={{ width: "27%" }} />
                                    <col style={{ width: "31%" }} />
                                    <col style={{ width: "8%" }} />
                                    <col style={{ width: "10%" }} />
                                    <col style={{ width: "24%" }} />
                                  </colgroup>

                                  <thead>
                                    <tr>
                                      <th style={tableHeadStyle}>
                                        PN
                                      </th>
                                      <th style={tableHeadStyle}>
                                        Nome da peça
                                      </th>
                                      <th style={tableHeadStyle}>
                                        Nível
                                      </th>
                                      <th style={tableHeadStyle}>
                                        Qtd.
                                      </th>
                                      <th style={tableHeadStyle}>
                                        Ações
                                      </th>
                                    </tr>
                                  </thead>

                                  <tbody>
                                    {ordered
                                      .filter(item =>
                                        matching.has(item.id) &&
                                        ancestorsVisible(item)
                                      )
                                      .map(item => {
                                        const children =
                                          vehicleItems.some(
                                            x => x.parent_id === item.id
                                          );

                                        const closed =
                                          collapsedPieces.has(item.id);

                                        // Recuo relativo à hierarquia.
                                        const depth = Math.max(
                                          0,
                                          item.level - 1
                                        );

                                        // Se o pai estiver em outro grupo,
                                        // o item continua acessível.
                                        const parentInGroup =
                                          item.parent_id
                                            ? groupIds.has(item.parent_id)
                                            : false;

                                        const indent = parentInGroup
                                          ? Math.min(depth, 10) * 14
                                          : 0;

                                        return (
                                          <tr key={item.id}>
                                            <td
                                              style={{
                                                ...tableCellStyle,
                                                paddingLeft: 8 + indent,
                                                whiteSpace: "nowrap"
                                              }}
                                            >
                                              <div
                                                style={{
                                                  display: "flex",
                                                  alignItems: "center",
                                                  gap: 5,
                                                  minWidth: 0
                                                }}
                                              >
                                                {children ? (
                                                  <button
                                                    type="button"
                                                    className="bom-action"
                                                    aria-label={
                                                      closed
                                                        ? "Expandir peça"
                                                        : "Recolher peça"
                                                    }
                                                    aria-expanded={
                                                      isSearching || !closed
                                                    }
                                                    onClick={() =>
                                                      togglePiece(item.id)
                                                    }
                                                    style={{
                                                      width: 20,
                                                      height: 22,
                                                      flexShrink: 0,
                                                      border: 0,
                                                      borderRadius: 4,
                                                      background: "#f0edfb",
                                                      color: colors.primary,
                                                      cursor: "pointer"
                                                    }}
                                                  >
                                                    {closed && !isSearching
                                                      ? "+"
                                                      : "−"}
                                                  </button>
                                                ) : (
                                                  <span
                                                    style={{
                                                      width: 20,
                                                      flexShrink: 0
                                                    }}
                                                  />
                                                )}

                                                <strong
                                                  title={item.part_number}
                                                  style={{
                                                    fontSize: 12,
                                                    overflow: "hidden",
                                                    textOverflow: "ellipsis"
                                                  }}
                                                >
                                                  {item.part_number}
                                                </strong>
                                              </div>
                                            </td>

                                            <td
                                              style={{
                                                ...tableCellStyle,
                                                color: "#526079",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                                whiteSpace: "nowrap"
                                              }}
                                              title={item.part_name}
                                            >
                                              {item.part_name}
                                            </td>

                                            <td style={tableCellStyle}>
                                              <span
                                                style={{
                                                  background: "#eef1f7",
                                                  color: "#61708a",
                                                  padding: "3px 7px",
                                                  borderRadius: 5,
                                                  fontSize: 10
                                                }}
                                              >
                                                {item.level}
                                              </span>
                                            </td>

                                            <td
                                              style={{
                                                ...tableCellStyle,
                                                fontVariantNumeric:
                                                  "tabular-nums"
                                              }}
                                            >
                                              {item.quantity}
                                            </td>

                                            <td style={tableCellStyle}>
                                              <div
                                                style={{
                                                  display: "flex",
                                                  gap: 4,
                                                  whiteSpace: "nowrap"
                                                }}
                                              >
                                                <button
                                                  type="button"
                                                  className="bom-action"
                                                  style={smallButton}
                                                  onClick={() =>
                                                    openNewChild(item)
                                                  }
                                                >
                                                  + Filho
                                                </button>

                                                <button
                                                  type="button"
                                                  className="bom-action"
                                                  style={smallButton}
                                                  onClick={() =>
                                                    openEdit(item)
                                                  }
                                                >
                                                  Editar
                                                </button>

                                                <button
                                                  type="button"
                                                  className="bom-action"
                                                  style={{
                                                    ...smallButton,
                                                    color: colors.danger
                                                  }}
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
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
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

          {vehicleItems.length === 0 && (
            <div
              style={{
                textAlign: "center",
                padding: 35,
                color: colors.muted
              }}
            >
              Nenhuma ocorrência cadastrada.
            </div>
          )}

          {vehicleItems.length > 0 &&
            isSearching &&
            matching.size === 0 && (
              <div
                style={{
                  textAlign: "center",
                  padding: 25,
                  color: colors.muted
                }}
              >
                Nenhuma peça encontrada.
              </div>
            )}
        </section>
      )}

      {/* FORMULÁRIO BOM */}

      {bomForm && (
        <section style={panelStyle}>
          <div
            style={{
              borderBottom: `1px solid ${colors.border}`,
              paddingBottom: 12,
              marginBottom: 16
            }}
          >
            <h3
              style={{
                margin: 0,
                fontSize: 16
              }}
            >
              {editingBom
                ? "Editar ocorrência"
                : "Nova ocorrência"}
            </h3>

            <p
              style={{
                margin: "5px 0 0",
                color: colors.muted,
                fontSize: 11
              }}
            >
              Os campos de identificação e hierarquia
              são calculados automaticamente.
            </p>
          </div>

          <form
            onSubmit={saveBom}
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(190px,1fr))",
              gap: 12
            }}
          >
            <label style={labelStyle}>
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
                  .filter(x => x.id !== editingBom)
                  .map(x => (
                    <option
                      key={x.id}
                      value={x.id}
                    >
                      {x.part_number} · {x.part_name}
                    </option>
                  ))}
              </select>
            </label>

            <label style={labelStyle}>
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
                    {part.part_number} · {part.part_name}
                  </option>
                ))}
              </select>
            </label>

            {([
              ["part_id", "PART_ID"],
              ["part_number", "PART_NUMBER"],
              ["part_name", "PART_NAME"],
              ["slim", "SLIM"],
              ["tree", "TREE"],
              ["l1_part_number", "L1_PART_NUMBER"],
              ["source_id", "SOURCE_ID"]
            ] as const).map(([key, label]) => (
              <label key={key} style={labelStyle}>
                {label} (automático)

                <input
                  style={automaticStyle}
                  readOnly
                  value={bomForm[key]}
                />
              </label>
            ))}

            <label style={labelStyle}>
              SEC {hasParent ? "(herdado)" : ""}

              <input
                style={
                  hasParent ? automaticStyle : fieldStyle
                }
                readOnly={hasParent}
                value={bomForm.sec}
                onChange={e =>
                  setBom("sec", e.target.value)
                }
              />
            </label>

            <label style={labelStyle}>
              ITEM_SFX {hasParent ? "(herdado)" : ""}

              <input
                style={
                  hasParent ? automaticStyle : fieldStyle
                }
                readOnly={hasParent}
                value={bomForm.item_sfx}
                onChange={e =>
                  setBom("item_sfx", e.target.value)
                }
              />
            </label>

            {([
              "basic_part_number",
              "gr",
              "sgr",
              "loc1",
              "loc2",
              "loc3",
              "color_indicator"
            ] as const).map(k => (
              <label key={k} style={labelStyle}>
                {k.toUpperCase()}

                <input
                  style={fieldStyle}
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

            <label style={labelStyle}>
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

            <label style={labelStyle}>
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
                    numeric(e.target.value, true)
                  )
                }
              />
            </label>

            <label style={labelStyle}>
              Peso (kg)

              <input
                style={fieldStyle}
                type="number"
                min="0"
                step="any"
                value={bomForm.weight_kg ?? ""}
                onChange={e =>
                  setBom(
                    "weight_kg",
                    numeric(e.target.value, true)
                  )
                }
              />
            </label>

            <label style={labelStyle}>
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

            <label style={labelStyle}>
              Fim de vigência

              <input
                style={fieldStyle}
                type="date"
                value={bomForm.end_date ?? ""}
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
                gridColumn: "1 / -1",
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                paddingTop: 14,
                borderTop: `1px solid ${colors.border}`
              }}
            >
              <button
                type="button"
                style={buttonStyle}
                onClick={() => {
                  setBomForm(null);
                  setEditingBom(null);
                }}
              >
                Cancelar
              </button>

              <button
                type="submit"
                style={primaryButton}
              >
                Salvar ocorrência
              </button>
            </div>
          </form>
        </section>
      )}

      {error && (
        <div
          role="alert"
          style={{
            padding: 12,
            background: "#fef2f2",
            color: colors.danger,
            borderRadius: 7,
            marginTop: 10
          }}
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          style={{
            padding: 12,
            background: "#ecfdf5",
            color: "#166534",
            borderRadius: 7,
            marginTop: 10
          }}
        >
          {notice}
        </div>
      )}
    </div>
  );
}
