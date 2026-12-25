import type { CostingType } from "./CostType";

// ==========================================
// BASE COMUM
// ==========================================

export interface BaseCostItem {
  id: string;

  quotation_id: string;

  // Componente da estrutura da cotação
  // ao qual este custo está associado.
  quotation_component_id: string;

  cost_type_id: string;

  currency: string;
  sequence: number;

  created_at: string;
  updated_at: string;
}

// ==========================================
// 1. RAW MATERIAL
// ==========================================

export interface RawMaterialCostItem
  extends BaseCostItem {

  costing_type: "RAW_MATERIAL";

  input_weight_g: number;
  output_weight_g: number;

  price_per_kg: number;
}

// ==========================================
// 2. PROCESS
// ==========================================

export interface ProcessCostItem
  extends BaseCostItem {

  costing_type: "PROCESS";

  process_cost: number;
  parts_per_process: number;

  mo_share: number;
  ener_share: number;
  ggf_share: number;
  dep_share: number;
}

// ==========================================
// 3. FREIGHT
// ==========================================

export interface FreightCostItem
  extends BaseCostItem {

  costing_type: "FREIGHT";

  origin: string;
  destination: string;

  unit_cost: number;
}

// ==========================================
// 4. BOP - BOUGHT OUT PARTS
// ==========================================

export interface BopCostItem
  extends BaseCostItem {

  costing_type: "BOP";

  unit_cost: number;
  quantity: number;
}

// ==========================================
// 5. TAX
// ==========================================

export interface TaxCostItem
  extends BaseCostItem {

  costing_type: "TAX";

  tax_rate: number;

  // Valor final informado pelo fornecedor
  // em BRL por peça cotada.
  total_value: number;

  currency: "BRL";
}

// ==========================================
// 6. AMORTIZATION
// ==========================================

export interface AmortizationCostItem
  extends BaseCostItem {

  costing_type: "AMORTIZATION";

  // Valor unitário informado pelo fornecedor
  unit_cost: number;

  // Campos informativos
  investment: number;
  amortization_volume: number;
}

// ==========================================
// 7. OTHERS
// ==========================================

export interface OthersCostItem
  extends BaseCostItem {

  costing_type: "OTHERS";

  unit_cost: number;
}

// ==========================================
// 8. MARKUP
// ==========================================

export interface MarkupCostItem
  extends BaseCostItem {

  costing_type: "MARKUP";

  percentage: number;

  // IDs dos componentes que compõem
  // a base de cálculo do MARKUP.
  base_cost_item_ids: string[];
}

// ==========================================
// 9. SGA
// ==========================================

export interface SgaCostItem
  extends BaseCostItem {

  costing_type: "SGA";

  percentage: number;

  // IDs dos componentes que compõem
  // a base de cálculo do SGA.
  base_cost_item_ids: string[];
}

// ==========================================
// UNIÃO DOS TIPOS
// ==========================================

export type CostItem =
  | RawMaterialCostItem
  | ProcessCostItem
  | FreightCostItem
  | BopCostItem
  | TaxCostItem
  | AmortizationCostItem
  | OthersCostItem
  | MarkupCostItem
  | SgaCostItem;

// ==========================================
// IDENTIFICAÇÃO DO TIPO
// ==========================================

export function getCostingType(
  item: CostItem
): CostingType {
  return item.costing_type;
}
