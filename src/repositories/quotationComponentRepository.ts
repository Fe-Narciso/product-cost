import type { QuotationComponent, SupplyStatus } from "../models/QuotationComponent";
import { getBomItems } from "./bomRepository";

const KEY = "product_cost_quotation_components";
export type EffectiveSupplyStatus = SupplyStatus | "INHERITED_NOT_SUPPLIED";

function read(): QuotationComponent[] {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw Error();
    return parsed as QuotationComponent[];
  } catch { throw new Error("Estrutura das cotações inválida no navegador."); }
}
function write(items: QuotationComponent[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(items)); }
  catch { throw new Error("Não foi possível salvar a estrutura da cotação."); }
}
export function getQuotationComponents(quotationId?: string): QuotationComponent[] {
  const items = read();
  return quotationId === undefined ? items : items.filter(x => x.quotation_id === quotationId);
}
export function getQuotationComponent(id: string): QuotationComponent | undefined {
  return read().find(x => x.id === id);
}
export function getEffectiveSupplyStatus(
  id: string,
  items: QuotationComponent[] = read()
): EffectiveSupplyStatus {
  const byId = new Map(items.map(x => [x.id, x]));
  const item = byId.get(id);
  if (!item) throw new Error("Componente da cotação não encontrado.");
  const visited = new Set<string>([id]);
  let parentId = item.parent_id;
  while (parentId) {
    if (visited.has(parentId)) throw new Error("Ciclo na estrutura da cotação.");
    visited.add(parentId);
    const parent = byId.get(parentId);
    if (!parent || parent.quotation_id !== item.quotation_id) {
      throw new Error("Pai ausente ou de outra cotação.");
    }
    if (parent.supply_status === "NOT_SUPPLIED") return "INHERITED_NOT_SUPPLIED";
    parentId = parent.parent_id;
  }
  return item.supply_status;
}
export function setQuotationComponentSupplyStatus(id: string, status: SupplyStatus): QuotationComponent {
  if (status !== "SUPPLIED" && status !== "NOT_SUPPLIED" && status !== "PENDING") {
    throw new Error("Declaração de fornecimento inválida.");
  }
  const items = read();
  const index = items.findIndex(x => x.id === id);
  if (index < 0) throw new Error("Componente da cotação não encontrado.");
  if (getEffectiveSupplyStatus(id, items) === "INHERITED_NOT_SUPPLIED") {
    throw new Error("Declaração bloqueada por ancestral não fornecido.");
  }
  const updated = { ...items[index], supply_status: status };
  items[index] = updated;
  write(items);
  return updated;
}

// Cópia independente da subárvore de uma ocorrência, preservando o vínculo com a BOM.
export function importQuotationStructure(quotationId: string, sourceBomItemId: string): QuotationComponent[] {
  if (!quotationId.trim()) throw new Error("Cotação obrigatória.");
  const existing = read();
  if (existing.some(x => x.quotation_id === quotationId)) {
    throw new Error("Esta cotação já possui estrutura importada.");
  }
  const all = getBomItems();
  const root = all.find(x => x.id === sourceBomItemId);
  if (!root) throw new Error("Ocorrência de origem não encontrada na BOM.");
  const vehicleItems = all.filter(x => x.vehicle_id === root.vehicle_id);
  const children = new Map<string, typeof vehicleItems>();
  for (const item of vehicleItems) {
    if (!item.parent_id) continue;
    const list = children.get(item.parent_id) ?? [];
    list.push(item);
    children.set(item.parent_id, list);
  }
  const result: QuotationComponent[] = [];
  const visited = new Set<string>();
  function visit(bomId: string, parentId: string | null, level: number): void {
    if (visited.has(bomId)) throw new Error("Ciclo ou duplicação na subárvore da BOM.");
    visited.add(bomId);
    const item = vehicleItems.find(x => x.id === bomId);
    if (!item) throw new Error("Componente ausente na BOM.");
    if (!item.part_id || !Number.isFinite(item.quantity) || item.quantity <= 0 ||
        (item.share !== null && (!Number.isFinite(item.share) || item.share < 0 || item.share > 100))) {
      throw new Error(`Dados inválidos na ocorrência ${item.id}.`);
    }
    const id = crypto.randomUUID();
    result.push({
      id, quotation_id: quotationId, bom_item_id: item.id, parent_id: parentId,
      part_id: item.part_id, level, tree: item.tree,
      quantity: item.quantity, share: item.share, supply_status: "PENDING"
    });
    for (const child of children.get(bomId) ?? []) visit(child.id, id, level + 1);
  }
  visit(root.id, null, 1);
  write([...existing, ...result]);
  return result;
}
