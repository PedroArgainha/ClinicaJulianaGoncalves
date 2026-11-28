import type { FormEvent } from 'react';
import { ArrowDown, ArrowUp, Eye, Plus, X } from 'lucide-react';
import { Button } from '@/components/backoffice/ui/button';
import ImageUpload from './ImageUpload';
import { Photo } from '@/components/Photo';
import type { Campaign, CampaignInput, CampaignOfferInput, Service } from '@/lib/api';
import { minutes } from '@/lib/format';
import { campaignMoney, promotionalPrice } from '@/lib/promotion';

const input='w-full min-w-0 border border-neutral-200 bg-white px-3 py-2.5 text-sm text-[#302820] focus:border-[#93714B] focus:outline-none focus:ring-1 focus:ring-[#93714B]';
const label='block space-y-2 text-xs font-semibold uppercase tracking-widest text-neutral-400';
const primary='bg-[#93714B] text-white hover:bg-[#795A37]';

interface Props {
  draft: CampaignInput;
  editing: Campaign | null;
  services: Service[];
  saving: boolean;
  uploading: boolean;
  formError: string;
  onChange: (value: CampaignInput) => void;
  onBusyChange: (busy: boolean) => void;
  onSave: (event: FormEvent) => void;
  onCancel: () => void;
  onPreview: () => void;
}

export default function CampaignForm({draft, editing, services, saving, uploading, formError, onChange, onBusyChange, onSave, onCancel, onPreview}: Props) {
  const change=<K extends keyof CampaignInput>(key:K,value:CampaignInput[K])=>onChange({...draft,[key]:value});
  function serviceFor(id:number) {return services.find(s=>s.id===id)??editing?.offers.find(s=>s.treatmentId===id);}
  function updateOffer(index:number,patch:Partial<CampaignOfferInput>) {change('offers',draft.offers.map((o,i)=>i===index?{...o,...patch}:o));}
  function move(index:number,direction:number) {
    const offers=[...draft.offers];const next=index+direction;if(next<0||next>=offers.length)return;
    [offers[index],offers[next]]=[offers[next],offers[index]];change('offers',offers.map((o,i)=>({...o,displayOrder:i})));
  }
  return (
<form className="campaign-inline-form" onSubmit={onSave}>
          <div className="campaign-form-body grid gap-6 lg:grid-cols-2">
            <fieldset className="min-w-0 space-y-5"><legend className={`${label} mb-4`}>Dados gerais da campanha</legend>
            <label className={label}>Nome interno<input className={input} value={draft.internalName} onChange={e=>change('internalName',e.target.value)} maxLength={160} required/></label>
            <label className={label}>Título do banner<input className={input} value={draft.title} onChange={e=>change('title',e.target.value)} maxLength={160} required/></label>
            <label className={label}>Texto do banner<textarea className={input} rows={3} value={draft.description??''} onChange={e=>change('description',e.target.value)} maxLength={500}/></label>
            <div className="space-y-2"><p className={label}>Imagem do banner (opcional)</p><ImageUpload label="Imagem do banner" value={draft.imageUrl??''} onChange={url=>change('imageUrl',url)} onBusyChange={onBusyChange}/></div>
            <div className="grid gap-4 sm:grid-cols-2"><label className={label}>Texto do botão<input className={input} value={draft.ctaText} maxLength={80} onChange={e=>change('ctaText',e.target.value)} required/></label><label className={label}>Ordem de apresentação<input type="number" min={0} step={1} className={input} value={draft.displayOrder} onChange={e=>change('displayOrder',Number(e.target.value))} required/></label></div>
            <div className="grid gap-4 sm:grid-cols-2"><label className={label}>Data de início<input className={input} type="date" value={draft.startsOn??''} onChange={e=>change('startsOn',e.target.value||null)} required={draft.active}/></label><label className={label}>Data de fim<input className={input} type="date" min={draft.startsOn??undefined} value={draft.endsOn??''} onChange={e=>change('endsOn',e.target.value||null)} required={draft.active}/></label></div>
            <label className="flex items-center gap-3 text-sm text-[#302820]"><input type="checkbox" className="accent-[#93714B]" checked={!draft.active} onChange={e=>change('active',!e.target.checked)}/>Desativar temporariamente</label>
            </fieldset>
            <fieldset className="min-w-0 space-y-4 border border-neutral-200 p-3"><legend className={`${label} px-1`}>Ofertas da campanha</legend>
              {draft.offers.map((offer,index)=>{const s=serviceFor(offer.treatmentId);return <div key={index} className="space-y-3 border-b border-neutral-200 pb-4 last:border-0">
                <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-[#795A37]">Oferta {index+1}{s?` — ${s.name}`:''}{offer.discountPercentage?` — ${offer.discountPercentage}%`:''}</h3><div className="flex gap-1"><button className="reservation-action" type="button" aria-label={`Subir oferta ${index+1}`} disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={16}/></button><button className="reservation-action" type="button" aria-label={`Descer oferta ${index+1}`} disabled={index===draft.offers.length-1} onClick={()=>move(index,1)}><ArrowDown size={16}/></button><button className="reservation-action" type="button" aria-label={`Remover oferta ${index+1}`} onClick={()=>change('offers',draft.offers.filter((_,i)=>i!==index).map((o,i)=>({...o,displayOrder:i})))}><X size={16}/></button></div></div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem] lg:grid-cols-1 xl:grid-cols-[minmax(0,1fr)_8rem]"><label className={label}>Serviço / Pack<select className={input} aria-label={`Serviço da oferta ${index+1}`} value={offer.treatmentId||''} onChange={e=>updateOffer(index,{treatmentId:Number(e.target.value)})} required><option value="">Selecionar serviço ou pack</option>{!services.some(item=>item.id===offer.treatmentId)&&s&&<option value={offer.treatmentId}>{s.name} — indisponível</option>}{services.map(item=><option key={item.id} value={item.id} disabled={draft.offers.some((o,i)=>i!==index&&o.treatmentId===item.id)}>{item.name}</option>)}</select></label>
                <label className={label}>Desconto (%)<input type="number" className={input} aria-label={`Desconto da oferta ${index+1}`} min="0.01" max="100" step="0.01" value={offer.discountPercentage||''} onChange={e=>updateOffer(index,{discountPercentage:Number(e.target.value)})} required/></label></div>
                {s&&<div className="flex items-center gap-3"><Photo src={s.imageUrl} alt={s.name} className="h-16 w-16 shrink-0"/><div className="text-sm"><p className="text-[#88776A]">Preço habitual: {campaignMoney(s.priceCents)}</p><p className="mt-1 font-semibold text-[#795A37]">Preço promocional: {campaignMoney(promotionalPrice(s.priceCents,offer.discountPercentage))}</p><p className="mt-1 text-xs text-[#88776A]">{minutes(s.durationMinutes)}</p></div></div>}
              </div>;})}
              {draft.offers.length<3&&<button type="button" className="clinic-btn" onClick={()=>change('offers',[...draft.offers,{treatmentId:0,discountPercentage:0,displayOrder:draft.offers.length}])}><Plus size={14}/>Adicionar oferta</button>}
              <p className="text-xs text-[#88776A]">Adicione de uma a três ofertas e use as setas para definir a ordem.</p>
            </fieldset>
            {formError&&<p role="alert" className="text-sm text-[#795A37] lg:col-span-2">{formError}</p>}

          </div>
          <div className="campaign-form-footer flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={saving||uploading} onClick={onPreview}><Eye size={14}/>Pré-visualizar</Button><Button type="button" variant="outline" disabled={saving||uploading} onClick={onCancel}>Cancelar</Button><Button className={primary} type="submit" disabled={saving||uploading||draft.offers.length===0}>{saving?'A guardar…':'Guardar'}</Button></div>
        </form>
  );
}
