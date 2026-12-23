export interface BomItem {
  id: string;
  vehicle_id: string;
  parent_id: string | null;
  level: number;
  tree: string;
  source_id: string;
  l1_part_number: string;
  sec: string;
  item_sfx: string;
  part_id: string;
  part_number: string;
  part_name: string;
  basic_part_number: string;
  slim: string;
  gr: string | null;
  sgr: string | null;
  loc1: string | null;
  loc2: string | null;
  loc3: string | null;
  begin_date: string;
  end_date: string | null;
  share: number | null;
  color_indicator: string | null;
  weight_kg: number | null;
  quantity: number;
}
