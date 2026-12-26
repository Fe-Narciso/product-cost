import type { CostItem } from "../models/CostItem";
import type { CostType } from "../models/CostType";
import { getCostTypes } from "./costTypeRepository";
import { getQuotation } from "./quotationRepository";
import { getQuotationComponent, getEffectiveSupplyStatus } from "./quotationComponentRepository";

const STORAGE_KEY = "product_cost_items";
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type CostItemInput = DistributiveOmit<CostItem, "id" | "created_at" | "updated_at">;

function readItems(): CostItem[] {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return [];
  try {
    const data: unknown = JSON.parse(stored);
    if (!Array.isArray(data)) throw new Error("Formato inválido.");
    return data as CostItem[];
  } catch { throw new Error("Não foi possível recuperar os componentes de custo."); }
}
function saveItems(items: CostItem[]): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
  catch { throw new Error("Não foi possível salvar os componentes de custo."); }
}
export function getCostItems(): CostItem[] { return readItems(); }
export function getCostItemsByQuotation(quotationId: string): CostItem[] {
  return readItems().filter(item => item.quotation_id === quotationId).sort((a, b) => a.sequence - b.sequence);
}
export function getCostItemsByCostType(costTypeId: string): CostItem[] {
  return readItems().filter(item => item.cost_type_id === costTypeId);
}
export function hasAssociatedCosts(costTypeId: string): boolean {
  return readItems().some(item => item.cost_type_id === costTypeId);
}
function resolveCostType(costTypeId: string): CostType {
  const costType = getCostTypes().find(item => item.id === costTypeId);
  if (!costType) throw new Error("Estrutura de custo não encontrada.");
  return costType;
}
function validateNumber(value: number, field: string, allowZero = true): void {
  if (!Number.isFinite(value) || value < 0 || (!allowZero && value === 0)) {
    throw new Error(`${field} possui valor inválido.`);
  }
}
function validateAllocation(quotationId: string, componentId: string): void {
  if (!getQuotation(quotationId)) throw new Error("Cotação não encontrada.");
  const component = getQuotationComponent(componentId);
  if (!component || component.quotation_id !== quotationId) {
    throw new Error("Componente não pertence à cotação.");
  }
  if (getEffectiveSupplyStatus(componentId) !== "SUPPLIED") {
    throw new Error("Somente componentes efetivamente fornecidos podem receber custos.");
  }
}
function validateItem(item: CostItemInput, existingId?: string): void {
  if (!item.quotation_id?.trim()) throw new Error("Cotação obrigatória.");
  if (!item.quotation_component_id?.trim()) throw new Error("Componente da cotação obrigatório.");
  validateAllocation(item.quotation_id, item.quotation_component_id);
  if (!item.currency?.trim()) throw new Error("Moeda obrigatória.");
  if (!Number.isInteger(item.sequence) || item.sequence < 0) throw new Error("Sequência inválida.");
  const costType = resolveCostType(item.cost_type_id);
  if (costType.costing_type !== item.costing_type) {
    throw new Error("O tipo do componente não corresponde à estrutura selecionada.");
  }
  if (!costType.active && !existingId) {
    throw new Error("Não é permitido criar custos com estruturas inativas.");
  }
  switch (item.costing_type) {
    case "RAW_MATERIAL":
      validateNumber(item.input_weight_g, "Peso de entrada", false);
      validateNumber(item.output_weight_g, "Peso de saída");
      validateNumber(item.price_per_kg, "Preço por kg");
      if (item.output_weight_g > item.input_weight_g) throw new Error("Peso de saída maior que o peso de entrada.");
      break;
    case "PROCESS": {
      validateNumber(item.process_cost, "Custo do processo");
      validateNumber(item.parts_per_process, "Peças por processo", false);
      const shares = [item.mo_share, item.ener_share, item.ggf_share, item.dep_share];
      shares.forEach(value => validateNumber(value, "Share"));
      if (Math.abs(shares.reduce((sum, value) => sum + value, 0) - 100) > 0.000001) {
        throw new Error("A soma dos shares deve ser 100%.");
      }
      break;
    }
    case "FREIGHT": validateNumber(item.unit_cost, "Custo de frete"); break;
    case "BOP":
      validateNumber(item.unit_cost, "Custo unitário");
      validateNumber(item.quantity, "Quantidade", false);
      break;
    case "TAX":
      if (item.currency !== "BRL") throw new Error("Impostos devem ser informados em BRL.");
      validateNumber(item.tax_rate, "Alíquota");
      validateNumber(item.total_value, "Valor do imposto");
      break;
    case "AMORTIZATION":
      validateNumber(item.unit_cost, "Custo unitário");
      validateNumber(item.investment, "Investimento");
      validateNumber(item.amortization_volume, "Volume", false);
      break;
    case "OTHERS": validateNumber(item.unit_cost, "Custo unitário"); break;
    case "MARKUP":
    case "SGA": {
      validateNumber(item.percentage, "Percentual");
      if (!Array.isArray(item.base_cost_item_ids) ||
          new Set(item.base_cost_item_ids).size !== item.base_cost_item_ids.length) {
        throw new Error("A base de cálculo contém componentes repetidos ou inválidos.");
      }
      const existing = readItems();
      for (const baseId of item.base_cost_item_ids) {
        const base = existing.find(x => x.id === baseId);
        if (!base || base.quotation_id !== item.quotation_id || base.id === existingId) {
          throw new Error("Base de cálculo deve conter custos existentes da mesma cotação, sem autorreferência.");
        }
      }
      break;
    }
  }
}
export function createCostItem(input: CostItemInput): CostItem {
  validateItem(input);
  const now = new Date().toISOString();
  const item = { ...input, id: crypto.randomUUID(), created_at: now, updated_at: now } as CostItem;
  saveItems([...readItems(), item]);
  return item;
}
export function updateCostItem(id: string, input: CostItemInput): CostItem {
  const items = readItems();
  const index = items.findIndex(item => item.id === id);
  if (index === -1) throw new Error("Componente não encontrado.");
  const original = items[index];
  if (original.cost_type_id !== input.cost_type_id ||
      original.costing_type !== input.costing_type ||
      original.quotation_id !== input.quotation_id ||
      original.quotation_component_id !== input.quotation_component_id) {
    throw new Error("Não é permitido alterar estrutura, cotação ou componente de alocação.");
  }
  validateItem(input, id);
  const updated = { ...original, ...input, updated_at: new Date().toISOString() } as CostItem;
  items[index] = updated;
  saveItems(items);
  return updated;
}
// Preserva todos os custos, inclusive os que ficaram bloqueados.
// Custos antigos sem vínculo não são elegíveis até migração assistida.
export function getCostItemsWithEligibility(quotationId: string): Array<{ item: CostItem; eligible: boolean }> {
  return getCostItemsByQuotation(quotationId).map(item => {
    const component = item.quotation_component_id ? getQuotationComponent(item.quotation_component_id) : undefined;
    return {
      item,
      eligible: !!component && component.quotation_id === quotationId &&
        getEffectiveSupplyStatus(component.id) === "SUPPLIED"
    };
  });
}
export function getEligibleCostItems(quotationId: string): CostItem[] {
  return getCostItemsWithEligibility(quotationId).filter(x => x.eligible).map(x => x.item);
}
