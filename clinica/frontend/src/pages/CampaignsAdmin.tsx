import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import BackofficeTable, { type Column } from '@/components/backoffice/BackofficeTable';
import CampaignForm from '@/components/backoffice/forms/CampaignForm';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/backoffice/ui/dialog';
import { Button } from '@/components/backoffice/ui/button';
import { CampaignPresentation } from '@/components/CampaignsPreview';
import { createCampaign, deleteCampaign, getOwnerCampaigns, getServices, setCampaignActive, updateCampaign, type Campaign, type CampaignInput, type CampaignOffer, type Service } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayISO } from '@/lib/format';

import { promotionalPrice } from '@/lib/promotion';

const columns:Column[]=[{key:'name',label:'Nome interno'},{key:'title',label:'Título do banner'},{key:'period',label:'Período'},{key:'status',label:'Estado'},{key:'count',label:'Ofertas'}];
const empty=():CampaignInput=>({internalName:'',title:'',description:'',imageUrl:'',startsOn:null,endsOn:null,active:true,ctaText:'Ver ofertas',displayOrder:0,offers:[]});
const primary='bg-[#93714B] text-white hover:bg-[#795A37]';
const dateLabel=(value:string|null)=>value?new Date(`${value}T12:00:00`).toLocaleDateString('pt-PT'):'—';

export default function CampaignsAdmin() {
  const {session,endExpiredSession}=useAuth();
  const token=session?.token??'';
  const [items,setItems]=useState<Campaign[]>([]);
  const [services,setServices]=useState<Service[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [draft,setDraft]=useState<CampaignInput|null>(null);
  const [editing,setEditing]=useState<Campaign|null>(null);
  const [target,setTarget]=useState<{campaign:Campaign; action:'toggle'|'delete'}|null>(null);
  const [actionError,setActionError]=useState('');
  const [preview,setPreview]=useState(false);
  const [saving,setSaving]=useState(false);
  const [uploading,setUploading]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const [baseline,setBaseline]=useState('');
  const [pending,setPending]=useState<null | {campaign?:Campaign; create?:boolean}>(null);
  const transition=useRef<ReturnType<typeof setTimeout> | null>(null);
  const opener=useRef<HTMLElement | null>(null);
  useEffect(()=>()=>{if(transition.current)clearTimeout(transition.current);},[]);
  const dirty=!!draft && JSON.stringify(draft)!==baseline;
  const panelId=editing?`campaign-panel-${editing.id}`:'campaign-panel-new';
  function afterCollapse(action:()=>void) {
    setExpanded(false);
    if(transition.current)clearTimeout(transition.current);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    transition.current=setTimeout(()=>{transition.current=null;action();},reduced?0:250);
  }
  function close() {
    if(saving||uploading||transition.current)return;
    if(dirty){setPending({});return;}
    discard();
  }
  function discard() {
    afterCollapse(()=>{setDraft(null);setPreview(false);opener.current?.focus({preventScroll:true});});
  }
  const [formError,setFormError]=useState('');
  const report=useCallback((cause:unknown)=>{if((cause as {status?:number}).status===401)endExpiredSession();return (cause as Error).message;},[endExpiredSession]);
  const load=useCallback(async()=>{
    setLoading(true);
    try {const [campaigns,catalog]=await Promise.all([getOwnerCampaigns(token),getServices()]);setItems(campaigns);setServices(catalog.filter(s=>s.priceCents>0));setError('');}
    catch(cause){setError(report(cause));}finally{setLoading(false);}
  },[token,report]);
  useEffect(()=>{void load();},[load]);
  const rows=useMemo(()=>items.map(c=>({id:c.id,name:c.internalName,title:c.title,period:`${dateLabel(c.startsOn)} — ${dateLabel(c.endsOn)}`,status:!c.active?'Inativa':c.startsOn&&c.startsOn>todayISO()?'Agendada':c.endsOn&&c.endsOn<todayISO()?'Terminada':'Ativa',count:c.offers.length})),[items]);
  function open(campaign?:Campaign) {
    if(saving||uploading||transition.current)return;
    opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const same=!!draft&&(editing?.id??null)===(campaign?.id??null);
    if(same){setExpanded(value=>!value);return;}
    if(draft&&dirty){setPending({campaign,create:!campaign});return;}
    if(draft)afterCollapse(()=>start(campaign));else start(campaign);
  }
  function start(campaign?:Campaign) {
    const value:CampaignInput=campaign?{internalName:campaign.internalName,title:campaign.title,description:campaign.description,imageUrl:campaign.imageUrl,startsOn:campaign.startsOn,endsOn:campaign.endsOn,active:campaign.active,ctaText:campaign.ctaText||'Ver ofertas',displayOrder:campaign.displayOrder,offers:campaign.offers.map(o=>({treatmentId:o.treatmentId,discountPercentage:o.discountPercentage,displayOrder:o.displayOrder}))}:empty();
    setEditing(campaign??null);setDraft(value);setBaseline(JSON.stringify(value));setFormError('');setPreview(false);
    // Mount closed first, then let CSS animate the intrinsic height.
    transition.current=setTimeout(()=>{setExpanded(true);transition.current=null;},20);
  }
  function serviceFor(id:number) {
    return services.find(s=>s.id===id)??editing?.offers.find(s=>s.treatmentId===id);
  }
  const selected:CampaignOffer[]=draft?.offers.flatMap((input,index)=>{
    const s=serviceFor(input.treatmentId);if(!s)return [];
    return [{...s,id:editing?.offers.find(o=>o.treatmentId===input.treatmentId)?.id??-(index+1),treatmentId:input.treatmentId,
      available:services.some(item=>item.id===input.treatmentId),discountPercentage:input.discountPercentage,
      promotionalPriceCents:promotionalPrice(s.priceCents,input.discountPercentage),displayOrder:index}];
  })??[];
  const previewCampaign=draft?{id:editing?.id??0,title:draft.title,description:draft.description,imageUrl:draft.imageUrl??'',startsOn:draft.startsOn??'',endsOn:draft.endsOn??'',ctaText:draft.ctaText,displayOrder:draft.displayOrder,offers:selected}:null;
  async function save(event:FormEvent) {
    event.preventDefault();if(!draft)return;setSaving(true);setFormError('');
    try {if(editing)await updateCampaign(token,editing.id,draft);else await createCampaign(token,draft);toast.success('Campanha guardada.');discard();window.dispatchEvent(new Event('clinica:campaigns-changed'));await load();}
    catch(cause){setFormError(report(cause));}finally{setSaving(false);}
  }
  function confirmAction(campaign:Campaign,action:'toggle'|'delete') {
    setActionError('');
    setTarget({campaign,action});
  }
  async function applyAction() {
    if(!target||saving)return;
    const {campaign,action}=target;
    setSaving(true);
    setActionError('');
    try {
      if(action==='delete'){
        await deleteCampaign(token,campaign.id);
        if(editing?.id===campaign.id){
          setDraft(null);
          setEditing(null);
          setExpanded(false);
          setPreview(false);
        }
        setItems(items=>items.filter(item=>item.id!==campaign.id));
        toast.success('Campanha eliminada.');
      }else{
        await setCampaignActive(token,campaign.id,!campaign.active);
        toast.success(campaign.active?'Campanha desativada.':'Campanha ativada.');
      }
      setTarget(null);
      window.dispatchEvent(new Event('clinica:campaigns-changed'));
      await load();
    }catch(cause){setActionError(report(cause));}finally{setSaving(false);}
  }
  const deleting=target?.action==='delete';
  const actionLabel=deleting?'Eliminar':target?.campaign.active?'Desativar':'Ativar';
  const panel=draft&&<div id={panelId} className="campaign-slide" data-open={expanded} inert={!expanded} aria-hidden={!expanded}>
    <div className="campaign-slide-clip"><section className="campaign-inline-panel" aria-labelledby={`${panelId}-title`}>
      <div className="mb-6 flex items-center justify-between gap-3"><h2 id={`${panelId}-title`} className="text-xl font-semibold text-[#1F1C19]">{editing?'Editar campanha':'Nova campanha'}</h2><button type="button" className="clinic-btn" disabled={saving||uploading} aria-expanded={expanded} aria-controls={panelId} onClick={()=>{setExpanded(false);document.querySelector<HTMLButtonElement>(`button[aria-controls="${panelId}"]`)?.focus({preventScroll:true});}}><ArrowUp size={14}/>Recolher</button></div>
      <CampaignForm draft={draft} editing={editing} services={services} saving={saving} uploading={uploading} formError={formError} onChange={setDraft} onBusyChange={setUploading} onSave={save} onCancel={close} onPreview={()=>setPreview(true)}/>
    </section></div>
  </div>;
  return <div className="clinic-campaigns-admin">
    {error&&<p role="alert" className="mb-4 text-sm text-[#795A37]">{error} <button className="underline" onClick={()=>void load()}>Tentar novamente</button></p>}
    <BackofficeTable title="Campanhas" columns={columns} data={rows} type="outros" showFilters={false} searchPlaceholder="Pesquisar campanhas..." toolbarActions={<button className="backoffice-btn" aria-expanded={!!draft&&!editing&&expanded} aria-controls="campaign-panel-new" onClick={()=>open()}><Plus size={14}/>Adicionar campanha</button>}
      beforeTable={!editing?panel:null} expandedRowId={expanded?editing?.id:undefined}
      onRowClick={row=>open(items.find(item=>item.id===row.id))}
      renderRowPanel={row=>editing?.id===row.id?panel:null}
      renderActions={row=>{
        const c=items.find(item=>item.id===row.id)!;
        return <>
          <button type="button" className="backoffice-action-btn" title="Editar campanha" aria-label={`Editar campanha ${c.internalName}`} aria-expanded={editing?.id===c.id&&expanded} aria-controls={`campaign-panel-${c.id}`} onClick={()=>open(c)}><Pencil size={16}/></button>
          <button type="button" className="backoffice-action-btn" title={c.active?'Desativar':'Ativar'} aria-label={`${c.active?'Desativar':'Ativar'} campanha ${c.internalName}`} disabled={saving||uploading} onClick={()=>confirmAction(c,'toggle')}><Power size={16}/></button>
          <button type="button" className="backoffice-action-btn delete" title="Eliminar campanha" aria-label={`Eliminar campanha ${c.internalName}`} disabled={saving||uploading} onClick={()=>confirmAction(c,'delete')}><Trash2 size={16}/></button>
        </>;
      }}/>
    {loading&&<p role="status" className="mt-3 text-sm text-[#88776A]">A carregar campanhas…</p>}
    <Dialog open={preview} onOpenChange={setPreview}><DialogContent className="campaign-preview-dialog bg-white sm:max-w-5xl"><DialogHeader><DialogTitle>Pré-visualização da campanha</DialogTitle><DialogDescription className="sr-only">Apresentação do banner e das ofertas no website.</DialogDescription></DialogHeader>{previewCampaign&&<CampaignPresentation campaign={previewCampaign} preview/>}</DialogContent></Dialog>
    <Dialog open={pending!==null} onOpenChange={value=>{if(!value)setPending(null);}}><DialogContent className="bg-white"><DialogHeader><DialogTitle>Descartar alterações?</DialogTitle><DialogDescription>Existem alterações por guardar nesta campanha.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={()=>setPending(null)}>Continuar a editar</Button><Button className={primary} onClick={()=>{const next=pending;setPending(null);if(next?.campaign||next?.create)afterCollapse(()=>start(next.campaign));else discard();}}>Descartar alterações</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={target!==null} onOpenChange={value=>{if(!value&&!saving)setTarget(null);}}>
      <DialogContent className="bg-white">
        <DialogHeader>
          <DialogTitle>{actionLabel} campanha?</DialogTitle>
          <DialogDescription>{deleting
            ?`A campanha «${target?.campaign.internalName}» será eliminada definitivamente. As reservas já feitas mantêm-se.`
            :target?.campaign.active?'A campanha deixa de ser apresentada. Os serviços e as reservas mantêm-se.':'A campanha será apresentada durante o período definido.'}</DialogDescription>
        </DialogHeader>
        {actionError&&<p role="alert" className="text-sm text-destructive">{actionError}</p>}
        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={()=>setTarget(null)}>Cancelar</Button>
          <Button variant={deleting?'destructive':'default'} className={deleting?undefined:primary} disabled={saving} onClick={applyAction}>
            {saving?(deleting?'A eliminar…':'A guardar…'):actionLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
