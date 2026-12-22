export type SupplyStatus =
  | "SUPPLIED"
  | "NOT_SUPPLIED"
  | "PENDING";

export interface QuotationComponent {
  id: string;

  quotation_id: string;
  bom_item_id: string;

  parent_id: string | null;

  part_id: string;

  level: number;
  tree: string;

  // Quantidade aplicada ao veículo
  quantity: number;

  // Participação na BOM
  share: number | null;

  // Resposta do fornecedor
  supply_status: SupplyStatus;
}
