import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Notice, Select } from '@/components/ui/field';
import { useAuth } from '@/lib/auth';
import { createCampaign, deleteCampaign, getOwnerCampaigns, updateCampaign, type Campaign, type CampaignInput } from '@/lib/api';

const empty: CampaignInput = {title:'',description:'',imageUrl:'',imageAlt:'',ctaLabel:'',ctaTarget:'',campaignType:'INSTITUTIONAL',startsOn:null,endsOn:null,active:false,sortOrder:0};
export default function CampaignsAdmin() {
  const {session}=useAuth();
  const [items,setItems]=useState<Campaign[]>([]);
  const [draft,setDraft]=useState<CampaignInput>({...empty});
  const [editing,setEditing]=useState<number|null>(null);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const load=useCallback(()=>{if(session?.token)getOwnerCampaigns(session.token).then(setItems).catch((e:Error)=>setError(e.message));},[session?.token]);
  useEffect(()=>{load();},[load]);
  const change=<K extends keyof CampaignInput>(key:K,value:CampaignInput[K])=>setDraft(d=>({...d,[key]:value}));
  async function save(e:FormEvent){e.preventDefault();if(!session)return;setSaving(true);setError('');try{
    if(editing)await updateCampaign(session.token,editing,draft);else await createCampaign(session.token,draft);
    toast.success('Campanha guardada.');setDraft({...empty});setEditing(null);load();
  }catch(e){setError((e as Error).message)}finally{setSaving(false)}}
  async function remove(id:number){if(!session||!window.confirm('Eliminar esta campanha?'))return;try{await deleteCampaign(session.token,id);toast.success('Campanha eliminada');load()}catch(e){setError((e as Error).message)}}
  return <div><header className="mb-8 border-b border-border pb-6"><p className="text-xs tracking-widest text-gold-deep">GESTÃO DE CONTEÚDOS</p><h2 className="mt-3 font-serif text-3xl italic">Campanhas e promoções</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">Banners e campanhas temáticas. A aplicação automática de descontos no preço da reserva necessita de integração adicional e não está ativa.</p></header>
    {error && <Notice>{error}</Notice>}
    <div className="mb-10 space-y-3">{items.length===0 && <p className="text-sm text-muted-foreground">Ainda não existem campanhas.</p>}
      {items.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4"><div><p className="font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{item.active?'Ativa':'Inativa'} · {item.campaignType} · {item.startsOn||'Sem início'} — {item.endsOn||'Sem fim'}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>{setEditing(item.id);setDraft({...item});window.scrollTo({top:0,behavior:'smooth'});}}>Editar</Button><Button size="sm" variant="quiet" onClick={()=>remove(item.id)}>Eliminar</Button></div></div>)}
    </div>
    <h3 className="mb-4 font-serif text-2xl italic">{editing?'Editar campanha':'Nova campanha'}</h3>
    <form onSubmit={save} className="grid gap-4 bg-card p-6 sm:grid-cols-2">
      <Field label="Título"><Input required maxLength={160} value={draft.title} onChange={e=>change('title',e.target.value)}/></Field>
      <Field label="Tipo"><Select value={draft.campaignType} onChange={e=>change('campaignType',e.target.value as CampaignInput['campaignType'])}><option value="INSTITUTIONAL">Banner institucional</option><option value="THEMATIC">Campanha temática</option><option value="PROMOTION">Promoção (apenas divulgação)</option></Select></Field>
      <Field label="Descrição"><Input value={draft.description||''} onChange={e=>change('description',e.target.value)}/></Field>
      <Field label="Imagem (URL /images/... ou https://)"><Input value={draft.imageUrl||''} onChange={e=>change('imageUrl',e.target.value)}/></Field>
      <Field label="Texto alternativo da imagem"><Input value={draft.imageAlt||''} onChange={e=>change('imageAlt',e.target.value)}/></Field>
      <Field label="Texto do botão"><Input value={draft.ctaLabel||''} onChange={e=>change('ctaLabel',e.target.value)}/></Field>
      <Field label="Destino do botão (rota interna)"><Input placeholder="/servicos" value={draft.ctaTarget||''} onChange={e=>change('ctaTarget',e.target.value)}/></Field>
      <Field label="Ordem"><Input type="number" value={draft.sortOrder} onChange={e=>change('sortOrder',Number(e.target.value))}/></Field>
      <Field label="Data de início"><Input type="date" value={draft.startsOn||''} onChange={e=>change('startsOn',e.target.value||null)}/></Field>
      <Field label="Data de fim"><Input type="date" value={draft.endsOn||''} onChange={e=>change('endsOn',e.target.value||null)}/></Field>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={draft.active} onChange={e=>change('active',e.target.checked)}/> Publicar campanha</label>
      <div className="flex gap-3"><Button type="submit" disabled={saving}>{saving?'A guardar…':'Guardar campanha'}</Button>{editing && <Button type="button" variant="outline" onClick={()=>{setEditing(null);setDraft({...empty})}}>Cancelar edição</Button>}</div>
    </form>
  </div>;
}
