import type { CostingType } from "./CostType";

export interface BaseCostItem {
  id: string;
  quotation_id: string;
  quotation_component_id: string;
  cost_type_id: string;
  currency: string;
  sequence: number;
  created_at: string;
  updated_at: string;
}
export interface RawMaterialCostItem extends BaseCostItem {
  costing_type: "RAW_MATERIAL";
  input_weight_g: number;
  output_weight_g: number;
  price_per_kg: number;
}
export interface ProcessCostItem extends BaseCostItem {
  costing_type: "PROCESS";
  process_cost: number;
  parts_per_process: number;
  mo_share: number;
  ener_share: number;
  ggf_share: number;
  dep_share: number;
}
export interface FreightCostItem extends BaseCostItem {
  costing_type: "FREIGHT";
  origin: string;
  destination: string;
  unit_cost: number;
}
export interface BopCostItem extends BaseCostItem {
  costing_type: "BOP";
  unit_cost: number;
  quantity: number;
}
export interface TaxCostItem extends BaseCostItem {
  costing_type: "TAX";
  tax_rate: number;
  total_value: number;
  currency: "BRL";
}
export interface AmortizationCostItem extends BaseCostItem {
  costing_type: "AMORTIZATION";
  unit_cost: number;
  investment: number;
  amortization_volume: number;
}
export interface OthersCostItem extends BaseCostItem {
  costing_type: "OTHERS";
  unit_cost: number;
}
export interface MarkupCostItem extends BaseCostItem {
  costing_type: "MARKUP";
  percentage: number;
  base_cost_item_ids: string[];
}
export interface SgaCostItem extends BaseCostItem {
  costing_type: "SGA";
  percentage: number;
  base_cost_item_ids: string[];
}
export type CostItem =
  | RawMaterialCostItem | ProcessCostItem | FreightCostItem
  | BopCostItem | TaxCostItem | AmortizationCostItem
  | OthersCostItem | MarkupCostItem | SgaCostItem;
export function getCostingType(item: CostItem): CostingType {
  return item.costing_type;
}
