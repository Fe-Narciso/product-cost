import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import type { Quotation } from "../models/Quotation";
import type { QuotationComponent, SupplyStatus } from "../models/QuotationComponent";
import { getParts } from "../repositories/partRepository";
import { getBomItems } from "../repositories/bomRepository";
import { getVehicles } from "../repositories/carRepository";
import { createQuotation, getQuotations, toggleQuotationActive, updateQuotation } from "../repositories/quotationRepository";
import { getQuotationComponents, getEffectiveSupplyStatus, setQuotationComponentSupplyStatus } from "../repositories/quotationComponentRepository";
import { getCostItemsByQuotation, getCostItemsWithEligibility } from "../repositories/costItemRepository";

const field: CSSProperties = { width: "100%", minWidth: 0, padding: "9px 10px", border: "1px solid #dbe0eb", borderRadius: 7, background: "white", color: "#27324b", fontSize: 12 };
const button: CSSProperties = { border: "1px solid #e3e7ef", background: "white", color: "#27324b", borderRadius: 7, padding: "8px 11px", cursor: "pointer", fontSize: 12 };
const primary: CSSProperties = { ...button, background: "#6752b8", borderColor: "#6752b8", color: "white", fontWeight: 600 };
const label: CSSProperties = { display: "flex", flexDirection: "column", gap: 5, fontSize: 11, fontWeight: 600, color: "#526079" };
const today = () => new Date().toLocaleDateString("en-CA");
const blank = { part_id: "", source_bom_item_id: "", quotation_number: "", supplier: "", quotation_date: today(), active: true };
function message(error: unknown): string { return error instanceof Error ? error.message : "Erro inesperado."; }

export default function QuotationsPage() {
  const [parts] = useState(getParts);
  const [vehicles] = useState(getVehicles);
  const [bom] = useState(getBomItems);
  const [quotations, setQuotations] = useState<Quotation[]>(getQuotations);
  const [components, setComponents] = useState<QuotationComponent[]>(getQuotationComponents);
  const [form, setForm] = useState({ ...blank });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedQuotation = quotations.find(x => x.id === selected);
  const current = components.filter(x => x.quotation_id === selected);
  const componentById = new Map(current.map(x => [x.id, x]));
  const sourceOptions = bom.filter(x => x.part_id === form.part_id);
  const availableOrigins = sourceOptions.map(x => ({
    item: x,
    vehicle: vehicles.find(v => v.id === x.vehicle_id)
  }));
  const partName = (id: string) => {
    const p = parts.find(x => x.id === id);
    return p ? `${p.part_number} · ${p.part_name}` : "Peça não encontrada";
  };
  function refresh() {
    setQuotations(getQuotations());
    setComponents(getQuotationComponents());
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      setError(""); setNotice("");
      const saved = editingId ? updateQuotation(editingId, form) : createQuotation(form);
      refresh(); setSelected(saved.id); setEditingId(null); setForm({ ...blank });
      setCollapsed(new Set());
      setNotice(editingId ? "Cotação atualizada." : "Cotação criada e estrutura importada.");
    } catch (e) { setError(message(e)); }
  }
  function edit(q: Quotation) {
    setEditingId(q.id);
    setForm({ part_id: q.part_id, source_bom_item_id: q.source_bom_item_id,
      quotation_number: q.quotation_number, supplier: q.supplier,
      quotation_date: q.quotation_date, active: q.active });
    setError("");
  }
  function cancel() { setEditingId(null); setForm({ ...blank }); setError(""); }
  function toggleActive(q: Quotation) {
    try { setError(""); toggleQuotationActive(q.id); refresh(); setNotice("Status da cotação atualizado."); }
    catch (e) { setError(message(e)); }
  }
  function setSupply(id: string, status: SupplyStatus) {
    try {
      setError(""); setQuotationComponentSupplyStatus(id, status);
      refresh(); setNotice("Declaração de fornecimento atualizada.");
    } catch (e) { setError(message(e)); }
  }
  function toggle(id: string) {
    setCollapsed(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  const children = new Map<string, QuotationComponent[]>();
  for (const c of current) {
    if (!c.parent_id) continue;
    const list = children.get(c.parent_id) ?? [];
    list.push(c); children.set(c.parent_id, list);
  }
  const ordered: QuotationComponent[] = [];
  const visited = new Set<string>();
  function walk(c: QuotationComponent) {
    if (visited.has(c.id)) return;
    visited.add(c.id); ordered.push(c);
    for (const child of children.get(c.id) ?? []) walk(child);
  }
  current.filter(c => !c.parent_id || !componentById.has(c.parent_id)).forEach(walk);
  current.forEach(walk);
  const needle = search.trim().toLowerCase();
  const matching = new Set<string>();
  for (const c of ordered) {
    const p = parts.find(x => x.id === c.part_id);
    if (!needle || [p?.part_number, p?.part_name, c.tree].some(x => x?.toLowerCase().includes(needle))) {
      matching.add(c.id);
      let parent = c.parent_id;
      const seen = new Set<string>();
      while (parent && !seen.has(parent)) { seen.add(parent); matching.add(parent); parent = componentById.get(parent)?.parent_id ?? null; }
    }
  }
  function visible(c: QuotationComponent) {
    if (!matching.has(c.id)) return false;
    if (needle) return true;
    let parent = c.parent_id;
    const seen = new Set<string>();
    while (parent && !seen.has(parent)) {
      if (collapsed.has(parent)) return false;
      seen.add(parent); parent = componentById.get(parent)?.parent_id ?? null;
    }
    return true;
  }
  const counts = { supplied: 0, notSupplied: 0, pending: 0, inherited: 0 };
  for (const c of current) {
    const status = getEffectiveSupplyStatus(c.id, current);
    if (status === "SUPPLIED") counts.supplied++;
    else if (status === "PENDING") counts.pending++;
    else if (status === "INHERITED_NOT_SUPPLIED") counts.inherited++;
    else counts.notSupplied++;
  }
  const costs = selected ? getCostItemsByQuotation(selected) : [];
  const eligibleCosts = selected ? getCostItemsWithEligibility(selected) : [];
  const eligibleIds = new Set(eligibleCosts.filter(x => x.eligible).map(x => x.item.id));
  const countCosts = (id: string) => costs.filter(x => x.quotation_component_id === id).length;
  const countEligible = (id: string) => costs.filter(x => x.quotation_component_id === id && eligibleIds.has(x.id)).length;

  return <div className="quotes-page">
    <style>{styles}</style>
    <section className="quotes-card">
      <div className="quotes-heading"><div><span className="quotes-eyebrow">QUOTATIONS</span><h3>Cadastro de cotações</h3><p>Selecione uma peça e uma ocorrência da BOM para copiar sua estrutura.</p></div></div>
      <form className="quotes-form" onSubmit={save}>
        <label style={label}>Peça principal *<select style={field} required disabled={!!editingId} value={form.part_id} onChange={e => setForm(p => ({ ...p, part_id: e.target.value, source_bom_item_id: "" }))}>
          <option value="">Selecione uma peça</option>{parts.map(p => <option key={p.id} value={p.id}>{p.part_number} · {p.part_name}</option>)}
        </select></label>
        <label style={label}>Estrutura de origem (BOM) *<select style={field} required disabled={!!editingId || !form.part_id} value={form.source_bom_item_id} onChange={e => setForm(p => ({ ...p, source_bom_item_id: e.target.value }))}>
          <option value="">Selecione a ocorrência</option>{availableOrigins.map(({ item, vehicle }) => <option key={item.id} value={item.id}>{vehicle?.model ?? "Veículo"} / {vehicle?.version ?? ""} · SEC {item.sec} · {item.tree}</option>)}
        </select></label>
        <label style={label}>Número da cotação *<input style={field} required value={form.quotation_number} onChange={e => setForm(p => ({ ...p, quotation_number: e.target.value }))}/></label>
        <label style={label}>Fornecedor *<input style={field} required value={form.supplier} onChange={e => setForm(p => ({ ...p, supplier: e.target.value }))}/></label>
        <label style={label}>Data *<input style={field} required type="date" value={form.quotation_date} onChange={e => setForm(p => ({ ...p, quotation_date: e.target.value }))}/></label>
        <label className="quotes-check"><input type="checkbox" checked={form.active} onChange={e => setForm(p => ({ ...p, active: e.target.checked }))}/> Ativa</label>
        <button type="submit" style={primary}>{editingId ? "Salvar alterações" : "+ Criar cotação"}</button>
        {editingId && <button type="button" style={button} onClick={cancel}>Cancelar edição</button>}
      </form>
      {form.part_id && sourceOptions.length === 0 && <p className="quotes-warning">Essa peça não possui ocorrência na BOM. Cadastre a estrutura antes de criar a cotação.</p>}
      <div className="quotes-scroll"><table className="quotes-table"><thead><tr><th>Cotação</th><th>Peça</th><th>Fornecedor</th><th>Data</th><th>Status</th><th>Ações</th></tr></thead><tbody>
        {quotations.map(q => <tr key={q.id} className={selected === q.id ? "quotes-selected" : ""}><td><strong>{q.quotation_number}</strong></td><td>{partName(q.part_id)}</td><td>{q.supplier}</td><td>{q.quotation_date}</td><td>{q.active ? "Ativa" : "Inativa"}</td><td className="quotes-actions"><button type="button" onClick={() => { setSelected(q.id); setCollapsed(new Set()); setSearch(""); }}>Abrir</button><button type="button" onClick={() => edit(q)}>Editar</button><button type="button" onClick={() => toggleActive(q)}>{q.active ? "Desativar" : "Ativar"}</button></td></tr>)}
      </tbody></table>{quotations.length === 0 && <p className="quotes-empty">Nenhuma cotação cadastrada.</p>}</div>
    </section>
    {selectedQuotation && <section className="quotes-card">
      <div className="quotes-heading"><div><span className="quotes-eyebrow">ESTRUTURA DA COTAÇÃO</span><h3>{selectedQuotation.quotation_number} · {partName(selectedQuotation.part_id)}</h3><p>Fornecedor: {selectedQuotation.supplier}. O status “Não fornece” bloqueia todos os descendentes.</p></div></div>
      <div className="quotes-summary"><span>Total: <strong>{current.length}</strong></span><span>Fornece: <strong>{counts.supplied}</strong></span><span>Não fornece: <strong>{counts.notSupplied}</strong></span><span>Herdado: <strong>{counts.inherited}</strong></span><span>Pendente: <strong>{counts.pending}</strong></span><span>Custos elegíveis: <strong>{eligibleIds.size}/{costs.length}</strong></span></div>
      <div className="quotes-tools"><input style={{...field, maxWidth: 380}} placeholder="Pesquisar PN, nome ou TREE" aria-label="Pesquisar estrutura" value={search} onChange={e => setSearch(e.target.value)}/><button type="button" style={button} onClick={() => setCollapsed(new Set())}>Expandir tudo</button><button type="button" style={button} onClick={() => setCollapsed(new Set(current.map(x => x.id)))}>Recolher tudo</button></div>
      <div className="quotes-scroll"><table className="quotes-table quotes-structure"><thead><tr><th>PN</th><th>Nome da peça</th><th>Nível</th><th>Qtd.</th><th>Fornecimento</th><th>COST_ITEMS</th></tr></thead><tbody>
        {ordered.filter(visible).map(c => {
          const p = parts.find(x => x.id === c.part_id);
          const effective = getEffectiveSupplyStatus(c.id, current);
          const inherited = effective === "INHERITED_NOT_SUPPLIED";
          const hasChildren = (children.get(c.id)?.length ?? 0) > 0;
          return <tr key={c.id}><td><div className="quotes-part" style={{ paddingLeft: Math.min(c.level - 1, 12) * 15 }}>
            {hasChildren ? <button type="button" className="quotes-expander" aria-label={collapsed.has(c.id) ? "Expandir" : "Recolher"} onClick={() => toggle(c.id)}>{collapsed.has(c.id) && !needle ? "+" : "−"}</button> : <span className="quotes-expander-space"/>}<strong>{p?.part_number ?? c.part_id}</strong></div></td>
            <td>{p?.part_name ?? "Peça não encontrada"}</td><td>{c.level}</td><td>{c.quantity}</td><td>{inherited ? <span className="quotes-inherited">🔒 Não fornece (herdado)</span> : <select aria-label={`Fornecimento de ${p?.part_number ?? c.id}`} style={field} value={c.supply_status} onChange={e => setSupply(c.id, e.target.value as SupplyStatus)}><option value="PENDING">Pendente</option><option value="SUPPLIED">Fornece</option><option value="NOT_SUPPLIED">Não fornece</option></select>}</td>
            <td>{countEligible(c.id)} elegíveis / {countCosts(c.id)} cadastrados</td></tr>;
        })}
      </tbody></table>{current.length === 0 && <p className="quotes-empty">Cotação sem estrutura importada.</p>}{current.length > 0 && needle && matching.size === 0 && <p className="quotes-empty">Nenhum componente encontrado.</p>}</div>
      <p className="quotes-help">Os custos associados a componentes não fornecidos permanecem armazenados, mas não são elegíveis para cálculo. O cadastro e a edição dos COST_ITEMS serão integrados na próxima etapa.</p>
    </section>}
    {error && <p role="alert" className="quotes-error">{error}</p>}
    {notice && <p role="status" className="quotes-notice">{notice}</p>}
  </div>;
}
const styles = `
.quotes-page{background:#f5f6fb;padding:14px;border-radius:12px;color:#27324b;font-family:Arial,sans-serif;font-size:12px}
.quotes-card{background:white;border:1px solid #e3e7ef;border-radius:12px;padding:18px;margin-bottom:16px}
.quotes-heading{display:flex;justify-content:space-between;gap:12px;margin-bottom:16px}.quotes-heading h3{margin:5px 0;font-size:18px}.quotes-heading p{margin:0;color:#778298;font-size:11px}.quotes-eyebrow{font-size:10px;letter-spacing:1px;font-weight:700;color:#6752b8}
.quotes-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));align-items:end;gap:12px;margin-bottom:18px}.quotes-check{display:flex;align-items:center;gap:7px;min-height:34px}
.quotes-scroll{overflow-x:auto}.quotes-table{width:100%;min-width:780px;border-collapse:collapse}.quotes-table th{background:#f8f9fc;color:#64748b;text-align:left;font-size:11px;padding:10px;border-bottom:1px solid #e3e7ef}.quotes-table td{padding:8px 10px;border-bottom:1px solid #edf0f5;vertical-align:middle}.quotes-table tbody tr:hover{background:#f8f7ff}.quotes-selected{background:#f0edfb}.quotes-actions{white-space:nowrap}.quotes-actions button,.quotes-expander{border:1px solid #e3e7ef;background:white;border-radius:5px;padding:4px 7px;margin-right:4px;cursor:pointer;font-size:11px}
.quotes-summary{display:flex;gap:9px;flex-wrap:wrap;margin-bottom:14px}.quotes-summary span{background:#f8f9fc;border:1px solid #edf0f5;border-radius:7px;padding:9px 11px}.quotes-tools{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}.quotes-structure{min-width:850px}.quotes-part{display:flex;align-items:center;gap:6px;white-space:nowrap}.quotes-expander{width:23px;flex-shrink:0;background:#eeeafb;color:#514095}.quotes-expander-space{width:23px;flex-shrink:0}.quotes-inherited{color:#b91c1c;font-weight:600;white-space:nowrap}.quotes-help{font-size:11px;color:#778298;margin:12px 0 0}.quotes-empty{padding:18px;color:#778298;text-align:center}.quotes-warning{color:#92400e;background:#fffbeb;padding:10px;border-radius:7px}.quotes-error{background:#fef2f2;color:#b91c1c;padding:12px;border-radius:7px}.quotes-notice{background:#ecfdf5;color:#166534;padding:12px;border-radius:7px}
.quotes-page button:focus-visible,.quotes-page select:focus-visible,.quotes-page input:focus-visible{outline:2px solid #6752b8;outline-offset:2px}
@media(max-width:600px){.quotes-page{padding:8px}.quotes-card{padding:12px}}
`;
