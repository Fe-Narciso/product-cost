export type BuyMakeType =
  | "BUY"
  | "MAKE"
  | "NO BUY";

export interface BomItem {
  id: string;

  vehicle_id: string;

  // Estrutura hierárquica
  parent_id: string | null;
  level: number;
  tree: string;

  // Identificação de origem
  source_id: string;
  l1_part_number: string;

  sec: string;
  item_sfx: string;

  // Peça
  part_id: string;
  part_number: string;
  part_name: string;

  basic_part_number: string;
  slim: string;

  // Cadeia de fornecimento
  gr: string | null;
  sgr: string | null;

  loc1: string | null;
  loc2: string | null;
  loc3: string | null;

  // Vigência
  begin_date: string;
  end_date: string | null;

  // Aplicação
  share: number | null;
  color_indicator: string | null;

  weight_kg: number | null;

  buy_make: BuyMakeType | null;

  // Quantidade aplicada ao veículo
  quantity: number;
}
