import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { Scissors, FileText, Clock, Tag } from 'lucide-react';
import ImageUpload from './ImageUpload';
import type { Category, StaffMember } from '@/lib/api';
import {treatmentAreas} from '@/lib/treatment-navigation';

export type ServiceFormValues = {
  navigationCategory: string|null;
  subcategory: string|null;
  requiresContact: boolean;
  withoutStaff: boolean;
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
  categoryId: number|null;
  staffIds: number[];
  imageUrl: string;
};

type Props = {
  initialData?: Partial<ServiceFormValues> & { duration?: number; price?: number };
  isReadOnly?: boolean;
  categories?: Category[];
  staff?: StaffMember[];
  onChange?: (value: ServiceFormValues) => void;
};

const inputClass = 'w-full bg-white border border-neutral-200 pl-10 pr-4 py-2.5 focus:outline-none focus:ring-1 focus:ring-[#93714B] focus:border-[#93714B] transition-all text-sm disabled:bg-neutral-50 disabled:text-neutral-500';
const labelClass = 'text-xs font-semibold text-neutral-400 uppercase tracking-widest';

const ServiceForm = forwardRef<{ submit: () => Promise<ServiceFormValues> }, Props>(function ServiceForm(
  { initialData, isReadOnly = false, categories = [], staff = [], onChange },
  ref
) {
  const [name, setName] = useState(initialData?.name ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [durationMinutes, setDuration] = useState(String(initialData?.durationMinutes ?? initialData?.duration ?? 60));
  const [price, setPrice] = useState(String(initialData?.priceCents !== undefined ? initialData.priceCents / 100 : initialData?.price ?? ''));
  const [categoryId, setCategory] = useState(String(initialData?.categoryId ?? categories[0]?.id ?? ''));
  const [staffIds, setStaffIds] = useState<number[]>(initialData?.staffIds ?? []);
  const initiallyAssigned = initialData?.staffIds ?? [];
  const providers = staff.filter(member => member.canProvideServices !== false);
  const activeProviders = providers.filter(member => member.active && !member.invitationPending);
  // A conta de administração (o programador) nunca é apresentada como prestadora.
  // Uma associação antiga é retirada ao guardar, desde que fique uma prestadora ativa.
  const administrativeIds = staff.filter(member => member.canProvideServices === false).map(member => member.id);
  const hasActiveProvider = activeProviders.some(member => staffIds.includes(member.id));
  const savedStaffIds = hasActiveProvider ? staffIds.filter(id => !administrativeIds.includes(id)) : staffIds;
  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl ?? '');
  const [navigationCategory,setNavigationCategory]=useState(initialData?.navigationCategory??'');
  const [subcategory,setSubcategory]=useState(initialData?.subcategory??'');
  const [requiresContact,setRequiresContact]=useState(initialData?.requiresContact??false);
  const [withoutStaff,setWithoutStaff]=useState(initialData?.withoutStaff??false);
  const [imageUploading, setImageUploading] = useState(false);

  const values: ServiceFormValues = {
    navigationCategory:navigationCategory||null,
    subcategory:subcategory||null,
    requiresContact,
    withoutStaff,
    name: name.trim(),
    description: description.trim(),
    durationMinutes: Number(durationMinutes),
    priceCents: Math.round(Number(price || 0) * 100),
    categoryId: Number(categoryId)||null,
    staffIds: savedStaffIds,
    imageUrl: imageUrl.trim(),
  };

  useImperativeHandle(ref, () => ({
    submit: async () => {
      if (imageUploading) throw new Error('Aguarde pelo carregamento da imagem.');
      if (
        !values.name || (!values.categoryId&&!values.navigationCategory) ||
        !Number.isFinite(values.priceCents) || values.priceCents < 0 ||
        !Number.isInteger(values.durationMinutes) ||
        values.durationMinutes < 15 || values.durationMinutes > 480
      ) {
        throw new Error('Preencha nome, categoria ou área no site, duração (15–480 min) e preço válido.');
      }
      if (!withoutStaff && staffIds.length === 0) {
        throw new Error('Selecione pelo menos uma colaboradora habilitada.');
      }
      return values;
    },
  }));

  useEffect(() => {
    onChange?.(values);
    // Conservar o contrato onChange existente; a função recebida deve ser estável.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, description, durationMinutes, price, categoryId, staffIds, imageUrl, navigationCategory, subcategory, requiresContact, withoutStaff]);

  return (
    <div className="space-y-6 pb-6">
      <div className="space-y-2">
        <label className={labelClass}>Nome do Serviço</label>
        <div className="relative">
          <Scissors className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
          <input className={inputClass} value={name} onChange={e => setName(e.target.value)} disabled={isReadOnly} placeholder="Ex.: Limpeza de pele" />
        </div>
      </div>

      <div className="space-y-2">
        <label className={labelClass}>Descrição</label>
        <div className="relative">
          <FileText className="absolute left-3 top-3 text-neutral-400" size={18} />
          <textarea className={`${inputClass} resize-none`} rows={3} value={description} onChange={e => setDescription(e.target.value)} disabled={isReadOnly} placeholder="Descreva o tratamento..." />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className={labelClass}>Duração (Minutos)</label>
          <div className="relative">
            <Clock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input type="number" min="15" max="480" className={inputClass} value={durationMinutes} onChange={e => setDuration(e.target.value)} disabled={isReadOnly} />
          </div>
        </div>
        <div className="space-y-2">
          <label className={labelClass}>Preço (EUR)</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-sm">€</span>
            <input type="number" min="0" step="0.01" className={inputClass} value={price} onChange={e => setPrice(e.target.value)} disabled={isReadOnly} />
          </div>
        </div>
      </div>

      {categories.length>0&&<div className="space-y-2">
        <label className={labelClass}>Categoria</label>
        <div className="relative">
          <Tag size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <select className={inputClass} disabled={isReadOnly} value={categoryId} onChange={e => setCategory(e.target.value)}>
            <option value="">Escolha uma categoria</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>}

      <div className="space-y-2"><label className={labelClass} htmlFor="service-public-area">Área no site</label><select id="service-public-area" className={inputClass} value={navigationCategory} onChange={e=>{setNavigationCategory(e.target.value);if(e.target.value!=='estetica-avancada')setSubcategory('');}} disabled={isReadOnly}><option value="">Usar a categoria atual</option>{treatmentAreas.map(area=><option key={area.key} value={area.key}>{area.name}</option>)}</select></div>
      {(navigationCategory==='estetica-avancada'||(!navigationCategory&&categories.find(c=>c.id===Number(categoryId))?.name==='Estética Avançada'))&&<div className="space-y-2"><label className={labelClass} htmlFor="service-subcategory">Grupo</label><select id="service-subcategory" className={inputClass} value={subcategory} onChange={e=>setSubcategory(e.target.value)} disabled={isReadOnly}><option value="">Sem grupo definido</option><option value="corpo">Tratamentos de corpo</option><option value="rosto">Tratamentos de rosto</option></select></div>}
      <label className="flex items-start gap-3 text-sm text-neutral-600"><input type="checkbox" className="mt-1 accent-[#93714B]" checked={requiresContact} disabled={isReadOnly} onChange={e=>setRequiresContact(e.target.checked)}/><span>Requer contacto prévio<span className="mt-1 block text-xs text-neutral-500">Apresentar “Pedir informações” e impedir a reserva online.</span></span></label>

      <label className="flex items-start gap-3 text-sm text-neutral-600"><input type="checkbox" className="mt-1 accent-[#93714B]" checked={withoutStaff} disabled={isReadOnly} onChange={e=>setWithoutStaff(e.target.checked)}/><span>Não ocupa as colaboradoras<span className="mt-1 block text-xs text-neutral-500">Pode ser marcado sempre que a clínica está aberta, mesmo com as colaboradoras ocupadas. Uma marcação de cada vez.</span></span></label>

      {!withoutStaff && <fieldset className="space-y-3 border border-neutral-200 p-3">
        <legend className={`${labelClass} px-1`}>Colaboradoras habilitadas</legend>
        {providers.filter(member => activeProviders.includes(member) || initiallyAssigned.includes(member.id)).map(member => <label key={member.id} className="flex items-center gap-3 text-sm text-[#302820]">
          <input type="checkbox" className="h-4 w-4 accent-[#93714B]" checked={staffIds.includes(member.id)} disabled={isReadOnly}
            onChange={event => setStaffIds(current => event.target.checked ? [...current, member.id] : current.filter(id => id !== member.id))}/>
          <span>{member.name}{member.role === 'OWNER' ? ' (proprietária)' : ''}{member.invitationPending ? ' — convite pendente' : !member.active ? ' — acesso removido' : ''}</span>
        </label>)}
        {!activeProviders.length && <p className="text-xs text-[#88776A]">Não existem prestadoras com acesso ativo.</p>}
        {!staffIds.length && !isReadOnly && <p className="text-xs text-[#795A37]">Selecione quem pode realizar este serviço.</p>}
        {providers.some(member => staffIds.includes(member.id) && !activeProviders.includes(member)) && <p className="text-xs text-[#88776A]">Só prestadoras com acesso ativo disponibilizam vagas.</p>}
      </fieldset>}

      <div className="space-y-3">
        <label className={labelClass}>
          Imagem do Serviço (Opcional)
        </label>

        <ImageUpload value={imageUrl} onChange={setImageUrl} disabled={isReadOnly} onBusyChange={setImageUploading} label="Imagem do serviço"/>
      </div>
    </div>
  );
});

export default ServiceForm;
