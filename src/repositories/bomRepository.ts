import type { BomItem } from "../models/BomItem";
import { getVehicles } from "./carRepository";
import { getParts } from "./partRepository";
const KEY = "product_cost_bom";
export type BomInput = Omit<BomItem, "id">;
function read(): BomItem[] {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try { const value: unknown = JSON.parse(raw); if (!Array.isArray(value)) throw Error(); return value as BomItem[]; }
  catch { throw new Error("Dados da BOM inválidos no navegador."); }
}
function write(items: BomItem[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(items)); }
  catch { throw new Error("Não foi possível salvar a BOM no navegador."); }
}
export function getBomItems(vehicleId?: string): BomItem[] {
  const items = read(); return vehicleId ? items.filter(x => x.vehicle_id === vehicleId) : items;
}
function validate(input: BomInput, existingId?: string): void {
  if (!getVehicles().some(v => v.id === input.vehicle_id)) throw new Error("Veículo inexistente.");
  if (!input.tree.trim() || !input.part_number.trim() || !input.part_name.trim()) throw new Error("TREE, número e nome da peça são obrigatórios.");
  if (!Number.isInteger(input.level) || input.level < 1) throw new Error("Nível deve ser inteiro positivo.");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) throw new Error("Quantidade aplicada deve ser maior que zero.");
  if (input.share !== null && (!Number.isFinite(input.share) || input.share < 0 || input.share > 100)) throw new Error("SHARE deve estar entre 0 e 100.");
  if (input.weight_kg !== null && (!Number.isFinite(input.weight_kg) || input.weight_kg < 0)) throw new Error("Peso inválido.");
  if (input.begin_date && input.end_date && input.end_date < input.begin_date) throw new Error("Vigência final anterior à inicial.");
  const part = getParts().find(p => p.id === input.part_id);
  if (!part) throw new Error("Selecione uma peça cadastrada em PARTS.");
  if (part.part_number !== input.part_number || part.part_name !== input.part_name) throw new Error("Os dados da peça não correspondem ao cadastro PARTS.");
  const expectedSource = [input.sec, input.item_sfx, input.tree].map(v => v.trim()).join("|");
  if (input.source_id !== expectedSource) throw new Error("SOURCE_ID deve ser gerado automaticamente.");
  const items = read();
  if (items.some(x => x.id !== existingId && x.vehicle_id === input.vehicle_id && x.tree.trim().toUpperCase() === input.tree.trim().toUpperCase() && x.sec.trim().toUpperCase() === input.sec.trim().toUpperCase() && x.item_sfx.trim().toUpperCase() === input.item_sfx.trim().toUpperCase())) throw new Error("Já existe ocorrência com SEC + ITEM_SFX + TREE neste veículo.");
  if (input.parent_id) {
    const parent = items.find(x => x.id === input.parent_id && x.vehicle_id === input.vehicle_id);
    if (!parent) throw new Error("Pai não encontrado no mesmo veículo.");
    if (parent.id === existingId) throw new Error("Uma ocorrência não pode ser seu próprio pai.");
    if (input.level !== parent.level + 1) throw new Error("Nível deve ser o nível do pai + 1.");
    if (existingId) {
      let cursor: BomItem | undefined = parent;
      const visited = new Set<string>();
      while (cursor) {
        if (cursor.id === existingId || visited.has(cursor.id)) throw new Error("Hierarquia circular inválida.");
        visited.add(cursor.id);
        cursor = items.find(x => x.id === cursor?.parent_id);
      }
    }
  } else if (input.level !== 1) throw new Error("Ocorrências sem pai devem ter nível 1.");
  if (existingId && items.some(x => x.parent_id === existingId && (x.vehicle_id !== input.vehicle_id || x.level !== input.level + 1))) throw new Error("Não é possível alterar veículo ou nível enquanto houver filhos vinculados.");
}
export function createBomItem(input: BomInput): BomItem {
  validate(input);
  const item: BomItem = { ...input, id: crypto.randomUUID(), tree: input.tree.trim(), part_number: input.part_number.trim(), part_name: input.part_name.trim() };
  write([...read(), item]); return item;
}
export function updateBomItem(id: string, input: BomInput): BomItem {
  const items = read(); const index = items.findIndex(x => x.id === id);
  if (index < 0) throw new Error("Ocorrência não encontrada.");
  validate(input, id);
  const item: BomItem = { ...input, id, tree: input.tree.trim(), part_number: input.part_number.trim(), part_name: input.part_name.trim() };
  items[index] = item; write(items); return item;
}
export function deleteBomItem(id: string): void {
  const items = read(); if (!items.some(x => x.id === id)) throw new Error("Ocorrência não encontrada.");
  if (items.some(x => x.parent_id === id)) throw new Error("Exclua primeiro as ocorrências filhas.");
  write(items.filter(x => x.id !== id));
}
