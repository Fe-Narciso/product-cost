import {
  hasAssociatedCosts
} from "./costItemRepository";

import type {
  CostType,
  CostingType,
  UomType
} from "../models/CostType";

const STORAGE_KEY = "product_cost_cost_types";

export type CostTypeInput = Omit<
  CostType,
  "id" | "created_at" | "updated_at"
>;

export const COSTING_TYPES: CostingType[] = [
  "RAW_MATERIAL",
  "PROCESS",
  "FREIGHT",
  "BOP",
  "TAX",
  "AMORTIZATION",
  "OTHERS",
  "MARKUP",
  "SGA"
];

export const UOM_TYPES: UomType[] = [
  "KG",
  "UNIT",
  "H",
  "M2",
  "%"
];

function normalize(value: string | null): string {
  return (value ?? "").trim().toUpperCase();
}

function normalizeOptional(
  value: string | null
): string | null {
  const result = value?.trim() ?? "";
  return result || null;
}

function normalizeInput(
  data: CostTypeInput
): CostTypeInput {
  return {
    ...data,
    category: data.category.trim(),
    description: data.description.trim(),
    specification: normalizeOptional(
      data.specification
    ),
    supplier: normalizeOptional(data.supplier),
    breakdown_code: normalize(data.breakdown_code)
  };
}

function sameIdentity(
  a: CostTypeInput,
  b: CostTypeInput
): boolean {
  return (
    a.costing_type === b.costing_type &&
    normalize(a.category) === normalize(b.category) &&
    normalize(a.description) === normalize(b.description) &&
    normalize(a.specification) ===
      normalize(b.specification) &&
    normalize(a.supplier) === normalize(b.supplier)
  );
}

function validate(
  data: CostTypeInput,
  existingId?: string
): void {
  if (!COSTING_TYPES.includes(data.costing_type)) {
    throw new Error("Tipo de custo inválido.");
  }

  if (!data.category.trim()) {
    throw new Error("Categoria obrigatória.");
  }

  if (!data.description.trim()) {
    throw new Error("Descrição obrigatória.");
  }

  if (!UOM_TYPES.includes(data.uom)) {
    throw new Error("Unidade de medida inválida.");
  }

  if (typeof data.active !== "boolean") {
    throw new Error("Campo active inválido.");
  }

  const duplicate = getCostTypes().find(
    item =>
      item.id !== existingId &&
      sameIdentity(item, data)
  );

  if (duplicate) {
    throw new Error(
      duplicate.active
        ? "Essa estrutura de custo já existe."
        : "Essa estrutura já existe e está inativa. Reative o registro existente."
    );
  }
}

export function getCostTypes(): CostType[] {
  const stored = localStorage.getItem(STORAGE_KEY);

  if (!stored) return [];

  try {
    const data: unknown = JSON.parse(stored);

    if (!Array.isArray(data)) {
      throw new Error("Formato inválido.");
    }

    return data as CostType[];
  } catch {
    throw new Error(
      "Não foi possível recuperar as estruturas de custo."
    );
  }
}

function saveCostTypes(items: CostType[]): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(items)
    );
  } catch {
    throw new Error(
      "Não foi possível salvar as estruturas."
    );
  }
}

export function createCostType(
  input: CostTypeInput
): CostType {
  const data = normalizeInput(input);

  validate(data);

  const now = new Date().toISOString();

  const item: CostType = {
    ...data,
    id: crypto.randomUUID(),
    created_at: now,
    updated_at: now
  };

  saveCostTypes([...getCostTypes(), item]);

  return item;
}

export function updateCostType(
  id: string,
  input: CostTypeInput
): CostType {
  const items = getCostTypes();

  const index = items.findIndex(
    item => item.id === id
  );

  if (index === -1) {
    throw new Error("Estrutura não encontrada.");
  }

  const original = items[index];
  const data = normalizeInput(input);

  if (
    hasAssociatedCosts &&
    !sameIdentity(original, data)
  ) {
    throw new Error(
      "Não é permitido alterar a identificação de uma estrutura com custos associados."
    );
  }

  validate(data, id);

  const updated: CostType = {
    ...original,
    ...data,
    updated_at: new Date().toISOString()
  };

  items[index] = updated;

  saveCostTypes(items);

  return updated;
}

export function toggleCostTypeActive(
  id: string
): CostType {
  const items = getCostTypes();

  const index = items.findIndex(
    item => item.id === id
  );

  if (index === -1) {
    throw new Error("Estrutura não encontrada.");
  }

  const updated: CostType = {
    ...items[index],
    active: !items[index].active,
    updated_at: new Date().toISOString()
  };

  items[index] = updated;

  saveCostTypes(items);

  return updated;
}
