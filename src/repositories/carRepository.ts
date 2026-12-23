import type { Vehicle } from "../models/Cars";
const KEY = "product_cost_vehicles";
export type VehicleInput = Omit<Vehicle, "id">;
function read(): Vehicle[] {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try { const data: unknown = JSON.parse(raw); if (!Array.isArray(data)) throw Error(); return data as Vehicle[]; }
  catch { throw new Error("Dados de veículos inválidos no navegador."); }
}
function write(items: Vehicle[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(items)); }
  catch { throw new Error("Não foi possível salvar veículos no navegador."); }
}
function validate(input: VehicleInput): void {
  if (!input.model.trim() || !input.type.trim() || !input.version.trim()) throw new Error("Modelo, tipo e versão são obrigatórios.");
  if (typeof input.active !== "boolean") throw new Error("Status inválido.");
}
export function getVehicles(): Vehicle[] { return read(); }
export function createVehicle(input: VehicleInput): Vehicle {
  validate(input);
  const item: Vehicle = { ...input, model: input.model.trim(), type: input.type.trim(), version: input.version.trim(), id: crypto.randomUUID() };
  write([...read(), item]); return item;
}
export function updateVehicle(id: string, input: VehicleInput): Vehicle {
  validate(input); const items = read(); const i = items.findIndex(x => x.id === id);
  if (i < 0) throw new Error("Veículo não encontrado.");
  const item: Vehicle = { ...input, model: input.model.trim(), type: input.type.trim(), version: input.version.trim(), id };
  items[i] = item; write(items); return item;
}
export function toggleVehicleActive(id: string): Vehicle {
  const item = read().find(x => x.id === id);
  if (!item) throw new Error("Veículo não encontrado.");
  return updateVehicle(id, { ...item, active: !item.active });
}
