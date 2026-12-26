import type { Quotation } from "../models/Quotation";
import { getParts } from "./partRepository";
import { getBomItems } from "./bomRepository";
import { importQuotationStructure } from "./quotationComponentRepository";

const KEY = "product_cost_quotations";
export type QuotationInput = Omit<Quotation, "id" | "created_at" | "updated_at">;

function read(): Quotation[] {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw Error();
    return parsed as Quotation[];
  } catch { throw new Error("Dados de cotações inválidos no navegador."); }
}
function write(items: Quotation[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(items)); }
  catch { throw new Error("Não foi possível salvar as cotações."); }
}
export function getQuotations(): Quotation[] { return read(); }
export function getQuotation(id: string): Quotation | undefined {
  return read().find(x => x.id === id);
}
function validate(input: QuotationInput): QuotationInput {
  if (typeof input.active !== "boolean") throw new Error("Status inválido.");
  const part = getParts().find(x => x.id === input.part_id);
  if (!part) throw new Error("Peça principal não cadastrada.");
  const source = getBomItems().find(x => x.id === input.source_bom_item_id);
  if (!source || source.part_id !== input.part_id) {
    throw new Error("A ocorrência de origem deve corresponder à peça cotada.");
  }
  const quotation_number = input.quotation_number?.trim();
  const supplier = input.supplier?.trim();
  const quotation_date = input.quotation_date?.trim();
  if (!quotation_number || !supplier) throw new Error("Número e fornecedor são obrigatórios.");
  if (!quotation_date || !/^\d{4}-\d{2}-\d{2}$/.test(quotation_date)) {
    throw new Error("Data deve estar no formato AAAA-MM-DD.");
  }
  const date = new Date(`${quotation_date}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== quotation_date) {
    throw new Error("Data inválida.");
  }
  return { ...input, quotation_number, supplier, quotation_date };
}
export function createQuotation(input: QuotationInput): Quotation {
  const normalized = validate(input);
  const now = new Date().toISOString();
  const item: Quotation = { ...normalized, id: crypto.randomUUID(), created_at: now, updated_at: now };
  // Importa primeiro; se a gravação da cotação falhar, remove a estrutura recém-criada.
  // A função de importação valida a estrutura e grava seus componentes de uma vez.
  write([...read(), item]);
  try {
    importQuotationStructure(item.id, item.source_bom_item_id);
  } catch (error) {
    try { write(read().filter(x => x.id !== item.id)); } catch { /* erro original preservado */ }
    throw error;
  }
  return item;
}
export function updateQuotation(id: string, input: QuotationInput): Quotation {
  const items = read();
  const index = items.findIndex(x => x.id === id);
  if (index < 0) throw new Error("Cotação não encontrada.");
  const original = items[index];
  if (input.part_id !== original.part_id || input.source_bom_item_id !== original.source_bom_item_id) {
    throw new Error("Não é possível trocar a peça ou a BOM de origem de uma cotação existente.");
  }
  const normalized = validate(input);
  const updated: Quotation = { ...original, ...normalized, updated_at: new Date().toISOString() };
  items[index] = updated;
  write(items);
  return updated;
}
export function toggleQuotationActive(id: string): Quotation {
  const quotation = getQuotation(id);
  if (!quotation) throw new Error("Cotação não encontrada.");
  return updateQuotation(id, { ...quotation, active: !quotation.active });
}
