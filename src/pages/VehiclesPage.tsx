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

  // Calcula todos os campos derivados da BOM.
  function deriveBom(
    input: BomInput
  ): BomInput {
    const parent = input.parent_id
      ? vehicleItems.find(
          x => x.id === input.parent_id
        )
      : null;

    const slim = input.slim.trim();

    // Raiz: TREE = SLIM
    // Filho: TREE = TREE do pai + ";" + SLIM
    const tree = slim
      ? parent
        ? `${parent.tree};${slim}`
        : slim
      : "";

    const sec = parent
      ? parent.sec
      : input.sec;

    const item_sfx = parent
      ? parent.item_sfx
      : input.item_sfx;

    // Raiz: L1_PART_NUMBER = PART_NUMBER
    // Filho: herdado do pai
    const l1_part_number = parent
      ? parent.l1_part_number
      : input.part_number;

    return {
      ...input,

      level: parent ? parent.level + 1 : 1,

      tree,
      sec,
      item_sfx,
      l1_part_number,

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
        // Mantém o registro visível para permitir
        // identificação e correção do vínculo.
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
            
