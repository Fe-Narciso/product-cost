// Tipos de custo
export type CostingType =
  | "RAW_MATERIAL"
  | "PROCESS"
  | "FREIGHT"
  | "BOP"
  | "TAX"
  | "AMORTIZATION"
  | "OTHERS"
  | "MARKUP"
  | "SGA";

// Unidades de medida
export type UomType =
  | "KG"
  | "UNIT"
  | "H"
  | "M2"
  | "%";

// Cadastro das estruturas de custo
export interface CostType {
  id: string;

  costing_type: CostingType;

  category: string;
  description: string;
  specification: string | null;
  supplier: string | null;

  uom: UomType;

  breakdown_code: string;

  active: boolean;

  created_at: string;
  updated_at: string;
}
