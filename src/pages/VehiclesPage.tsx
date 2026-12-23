import { useState } from "react";
import type { Vehicle } from "../models/Cars";
import type { BomItem } from "../models/BomItem";
import { getParts } from "../repositories/partRepository";
import { createVehicle, getVehicles, toggleVehicleActive, updateVehicle } from "../repositories/carRepository";
import { createBomItem, deleteBomItem, getBomItems, updateBomItem } from "../repositories/bomRepository";
import type { BomInput } from "../repositories/bomRepository";

const emptyVehicle = { model: "", type: "", version: "", active: true };
function emptyBom(vehicle_id: string, parent?: BomItem): BomInput {
  return { vehicle_id, parent_id: parent?.id ?? null, level: parent ? parent.level + 1 : 1,
    tree: "", source_id: "", l1_part_number: parent?.l1_part_number ?? "", sec: "", item_sfx: "",
    part_id: "", part_number: "", part_name: "", basic_part_number: "", slim: "",
    gr: null, sgr: null, loc1: null, loc2: null, loc3: null, begin_date: "", end_date: null,
    share: null, color_indicator: null, weight_kg: null, quantity: 1 };
}
const fieldStyle: React.CSSProperties = { padding: "9px", border: "1px solid #cbd5e1", borderRadius: 7, width: "100%", minWidth: 0 };
const panelStyle: React.CSSProperties = { background: "white", border: "1px solid #e2e8f0", borderRadius: 14, padding: 20, marginBottom: 18 };
function text(v: string | null): string { return v ?? ""; }
function optional(v: string): string | null { return v.trim() || null; }
function numeric(v: string, nullable = false): number | null { if (nullable && !v.trim()) return null; return Number(v); }
export default function VehiclesPage() {
  const [parts] = useState(getParts);
  const [vehicles, setVehicles] = useState<Vehicle[]>(getVehicles);
  const [items, setItems] = useState<BomItem[]>(getBomItems);
  const [selected, setSelected] = useState("");
  const [vehicleForm, setVehicleForm] = useState(emptyVehicle);
  const [editingVehicle, setEditingVehicle] = useState<string | null>(null);
  const [bomForm, setBomForm] = useState<BomInput | null>(null);
  const [editingBom, setEditingBom] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  function refresh() { setVehicles(getVehicles()); setItems(getBomItems()); }
  function run(action: () => void) { try { setError(""); setNotice(""); action(); refresh(); setNotice("Alterações salvas neste navegador."); } catch (e) { setError(e instanceof Error ? e.message : "Erro inesperado."); } }
  const vehicleItems = items.filter(x => x.vehicle_id === selected);
  const selectedVehicle = vehicles.find(x => x.id === selected);
  function saveVehicle(e: React.FormEvent) { e.preventDefault(); run(() => {
    const saved = editingVehicle ? updateVehicle(editingVehicle, vehicleForm) : createVehicle(vehicleForm);
    setSelected(saved.id); setEditingVehicle(null); setVehicleForm(emptyVehicle);
  }); }
  function saveBom(e: React.FormEvent) { e.preventDefault(); if (!bomForm) return; run(() => {
    if (editingBom) updateBomItem(editingBom, bomForm); else createBomItem(bomForm);
    setBomForm(null); setEditingBom(null);
  }); }
  function setBom<K extends keyof BomInput>(key: K, value: BomInput[K]) {
    setBomForm(prev => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      if (key === "sec" || key === "item_sfx" || key === "tree") next.source_id = [next.sec, next.item_sfx, next.tree].map(v => v.trim()).join("|");
      return next;
    });
  }
  function selectPart(id: string) {
    const part = parts.find(p => p.id === id);
    setBomForm(prev => prev ? { ...prev,
      part_id: part?.id ?? "", part_number: part?.part_number ?? "", part_name: part?.part_name ?? "",
      slim: part?.slim ?? "", basic_part_number: part?.part_number ?? ""
    } : prev);
  }
  const byId = new Map(vehicleItems.map(x => [x.id, x]));
  function ancestorsVisible(item: BomItem): boolean {
    let current = item; const visited = new Set<string>();
    while (current.parent_id) {
      if (visited.has(current.parent_id)) return false;
      visited.add(current.parent_id);
      if (collapsed.has(current.parent_id)) return false;
      const parent = byId.get(current.parent_id); if (!parent) break; current = parent;
    }
    return true;
  }
  const search = filter.trim().toLowerCase();
  const matching = new Set<string>();
  for (const item of vehicleItems) {
    if (!search || [item.tree, item.part_number, item.part_name, item.source_id, item.sec, item.item_sfx].some(v => v.toLowerCase().includes(search))) {
      matching.add(item.id);
      let parent = item.parent_id; const visited = new Set<string>();
      while (parent && !visited.has(parent)) { matching.add(parent); visited.add(parent); parent = byId.get(parent)?.parent_id ?? null; }
    }
  }
  const visible = [...vehicleItems].filter(x => matching.has(x.id) && (search || ancestorsVisible(x)))
    .sort((a,b) => a.tree.localeCompare(b.tree, undefined, { numeric: true }) || a.level-b.level);
  return <div>
    <section style={panelStyle}>
      <h3>Veículos</h3>
      <form onSubmit={saveVehicle} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 10, alignItems: "end" }}>
        {(["model", "type", "version"] as const).map(k => <label key={k}>{ {model:"Modelo",type:"Tipo",version:"Versão"}[k] }<input style={fieldStyle} required value={vehicleForm[k]} onChange={e => setVehicleForm(p => ({...p,[k]:e.target.value}))}/></label>)}
        <label><input type="checkbox" checked={vehicleForm.active} onChange={e => setVehicleForm(p => ({...p,active:e.target.checked}))}/> Ativo</label>
        <button type="submit">{editingVehicle ? "Salvar veículo" : "Cadastrar veículo"}</button>
        {editingVehicle && <button type="button" onClick={() => {setEditingVehicle(null);setVehicleForm(emptyVehicle);}}>Cancelar</button>}
      </form>
      <div style={{overflowX:"auto",marginTop:18}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr><th>Modelo</th><th>Tipo</th><th>Versão</th><th>Status</th><th>Ações</th></tr></thead><tbody>
      {vehicles.map(v => <tr key={v.id} style={{background:selected===v.id?"#eff6ff":"transparent"}}><td>{v.model}</td><td>{v.type}</td><td>{v.version}</td><td>{v.active?"Ativo":"Inativo"}</td><td><button type="button" onClick={() => {setSelected(v.id);setBomForm(null);}}>Abrir BOM</button>{" "}<button type="button" onClick={() => {setEditingVehicle(v.id);setVehicleForm({model:v.model,type:v.type,version:v.version,active:v.active});}}>Editar</button>{" "}<button type="button" onClick={() => run(() => {toggleVehicleActive(v.id);})}>{v.active?"Desativar":"Ativar"}</button></td></tr>)}
      </tbody></table></div>
    </section>
    {selectedVehicle && <section style={panelStyle}>
      <h3>BOM: {selectedVehicle.model} / {selectedVehicle.version}</h3>
      <p style={{color:"#64748b"}}>Quantidades já aplicadas ao veículo. TREE é a posição física; não define fornecimento ou cobertura de custo.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:12}}><input aria-label="Pesquisar BOM" placeholder="Pesquisar TREE, peça, descrição ou origem" value={filter} onChange={e => setFilter(e.target.value)} style={{...fieldStyle,maxWidth:400}}/><button type="button" onClick={() => {setEditingBom(null);setBomForm(emptyBom(selected));}}>Nova ocorrência raiz</button><button type="button" onClick={() => setCollapsed(new Set())}>Expandir tudo</button></div>
      <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}><thead><tr><th style={{textAlign:"left"}}>TREE / Peça</th><th>Quantidade aplicada</th><th>SHARE (%)</th><th>SEC / ITEM_SFX</th><th>Ações</th></tr></thead><tbody>
        {visible.map(item => {const children = vehicleItems.some(x => x.parent_id===item.id);return <tr key={item.id} style={{borderTop:"1px solid #e2e8f0"}}><td style={{padding:"10px 4px",paddingLeft:Math.min(item.level-1,12)*18+4}}>{children && <button type="button" aria-label={collapsed.has(item.id)?"Expandir":"Recolher"} onClick={() => setCollapsed(prev => {const next=new Set(prev);if(next.has(item.id))next.delete(item.id);else next.add(item.id);return next;})}>{collapsed.has(item.id)?"+":"−"}</button>} <strong>{item.tree}</strong> · {item.part_number}<br/><span style={{color:"#64748b"}}>{item.part_name}</span></td><td style={{textAlign:"center"}}>{item.quantity}</td><td style={{textAlign:"center"}}>{item.share??"-"}</td><td style={{textAlign:"center"}}>{item.sec} / {item.item_sfx}</td><td style={{whiteSpace:"nowrap"}}><button type="button" onClick={() => {setEditingBom(null);setBomForm(emptyBom(selected,item));}}>+ Filho</button>{" "}<button type="button" onClick={() => {const {id,...rest}=item;void id;setEditingBom(item.id);setBomForm(rest);}}>Editar</button>{" "}<button type="button" onClick={() => {if(window.confirm("Excluir esta ocorrência?"))run(() => deleteBomItem(item.id));}}>Excluir</button></td></tr>;})}
      </tbody></table></div>{vehicleItems.length===0 && <p>Nenhuma ocorrência cadastrada.</p>}
    </section>}
    {bomForm && <section style={panelStyle}><h3>{editingBom?"Editar ocorrência":"Nova ocorrência"}</h3>
      <form onSubmit={saveBom} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12}}>
        <label>Peça pai<select style={fieldStyle} value={bomForm.parent_id??""} onChange={e => {const p=vehicleItems.find(x=>x.id===e.target.value);setBomForm(old=>old?{...old,parent_id:p?.id??null,level:p?p.level+1:1}:old);}}><option value="">Raiz (nível 1)</option>{vehicleItems.filter(x=>x.id!==editingBom).map(x=><option key={x.id} value={x.id}>{x.tree} · {x.part_number}</option>)}</select></label>
        <label>Peça cadastrada *<select required style={fieldStyle} value={bomForm.part_id} onChange={e=>selectPart(e.target.value)}><option value="">Selecione uma peça</option>{parts.map(part=><option key={part.id} value={part.id}>{part.part_number} · {part.part_name} · {part.color_code}</option>)}</select></label>
        <label>SOURCE_ID (automático)<input style={fieldStyle} readOnly value={bomForm.source_id}/></label>
        <label>PART_ID (automático)<input style={fieldStyle} readOnly value={bomForm.part_id}/></label>
        <label>PART_NUMBER (automático)<input style={fieldStyle} readOnly value={bomForm.part_number}/></label>
        <label>PART_NAME (automático)<input style={fieldStyle} readOnly value={bomForm.part_name}/></label>
        <label>SLIM (automático)<input style={fieldStyle} readOnly value={bomForm.slim}/></label>
        {(["tree","sec","item_sfx","l1_part_number","basic_part_number","gr","sgr","loc1","loc2","loc3","color_indicator"] as const).map(k => <label key={k}>{k.toUpperCase()}{["tree","part_number","part_name"].includes(k)?" *":""}<input style={fieldStyle} required={["tree","part_number","part_name"].includes(k)} value={text(bomForm[k])} onChange={e=>setBom(k,(["gr","sgr","loc1","loc2","loc3","color_indicator"].includes(k)?optional(e.target.value):e.target.value) as never)}/></label>)}
        <label>Quantidade aplicada *<input style={fieldStyle} type="number" min="0.000001" step="any" required value={bomForm.quantity} onChange={e=>setBom("quantity",Number(e.target.value))}/></label>
        <label>SHARE (%)<input style={fieldStyle} type="number" min="0" max="100" step="any" value={bomForm.share??""} onChange={e=>setBom("share",numeric(e.target.value,true))}/></label>
        <label>Peso (kg)<input style={fieldStyle} type="number" min="0" step="any" value={bomForm.weight_kg??""} onChange={e=>setBom("weight_kg",numeric(e.target.value,true))}/></label>
        <label>Início de vigência<input style={fieldStyle} type="date" value={bomForm.begin_date} onChange={e=>setBom("begin_date",e.target.value)}/></label>
        <label>Fim de vigência<input style={fieldStyle} type="date" value={bomForm.end_date??""} onChange={e=>setBom("end_date",optional(e.target.value))}/></label>
        <div style={{display:"flex",gap:8,alignItems:"end"}}><button type="submit">Salvar ocorrência</button><button type="button" onClick={()=>{setBomForm(null);setEditingBom(null);}}>Cancelar</button></div>
      </form><p style={{fontSize:12,color:"#64748b"}}>Nível calculado a partir do pai. SOURCE_ID é gerado provisoriamente como SEC|ITEM_SFX|TREE; confirme o formato oficial antes de importar dados reais.</p>
    </section>}
    {error && <p role="alert" style={{color:"#b91c1c"}}>{error}</p>}
    {notice && <p role="status" style={{color:"#166534"}}>{notice}</p>}
  </div>;
}
