import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { Scissors, FileText, Clock, Camera, Users, Tag } from 'lucide-react';
import type { Category, StaffMember } from '@/lib/api';

export type ServiceFormValues = {
  name: string; description: string; durationMinutes: number; priceCents: number;
  categoryId: number; staffIds: number[]; imageUrl: string;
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
  { initialData, isReadOnly = false, categories = [], staff = [], onChange }, ref
) {
  const [name, setName] = useState(initialData?.name ?? '');
  const [description, setDescription] = useState(initialData?.description ?? '');
  const [durationMinutes, setDuration] = useState(String(initialData?.durationMinutes ?? initialData?.duration ?? 60));
  const [price, setPrice] = useState(String(initialData?.priceCents !== undefined ? initialData.priceCents / 100 : initialData?.price ?? ''));
  const [categoryId, setCategory] = useState(String(initialData?.categoryId ?? categories[0]?.id ?? ''));
  const [staffIds, setStaffIds] = useState<number[]>(initialData?.staffIds ?? []);
  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl ?? '');
  const values: ServiceFormValues = {
    name: name.trim(), description: description.trim(),
    durationMinutes: Number(durationMinutes), priceCents: Math.round(Number(price || 0) * 100),
    categoryId: Number(categoryId), staffIds, imageUrl: imageUrl.trim()
  };
  useImperativeHandle(ref, () => ({ submit: async () => {
    if (!values.name || !values.categoryId || !Number.isFinite(values.priceCents) || values.priceCents < 0 ||
      !Number.isInteger(values.durationMinutes) || values.durationMinutes < 15 || values.durationMinutes > 480 || staffIds.length === 0) {
      throw new Error('Preencha nome, categoria, duração (15–480 min), preço válido e pelo menos uma colaboradora.');
    }
    return values;
  }}));
  useEffect(() => { onChange?.(values); }, [name, description, durationMinutes, price, categoryId, staffIds, imageUrl]);
  return <div className="space-y-6 pb-6">
    <div className="space-y-2">
      <label className={labelClass}>Nome do Serviço</label>
      <div className="relative"><Scissors className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18}/>
        <input className={inputClass} value={name} onChange={e=>setName(e.target.value)} disabled={isReadOnly} placeholder="Ex.: Limpeza de pele" /></div>
    </div>
    <div className="space-y-2"><label className={labelClass}>Descrição</label>
      <div className="relative"><FileText className="absolute left-3 top-3 text-neutral-400" size={18}/>
        <textarea className={`${inputClass} resize-none`} rows={3} value={description} onChange={e=>setDescription(e.target.value)} disabled={isReadOnly} placeholder="Descreva o tratamento..." /></div>
    </div>
    <div className="grid grid-cols-2 gap-4">
      <div className="space-y-2"><label className={labelClass}>Duração (Minutos)</label><div className="relative"><Clock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"/><input type="number" min="15" max="480" className={inputClass} value={durationMinutes} onChange={e=>setDuration(e.target.value)} disabled={isReadOnly}/></div></div>
      <div className="space-y-2"><label className={labelClass}>Preço (EUR)</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-sm">€</span><input type="number" min="0" step="0.01" className={inputClass} value={price} onChange={e=>setPrice(e.target.value)} disabled={isReadOnly}/></div></div>
    </div>
    <div className="space-y-2"><label className={labelClass}>Categoria</label><div className="relative"><Tag size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"/><select className={inputClass} disabled={isReadOnly} value={categoryId} onChange={e=>setCategory(e.target.value)}><option value="">Escolha uma categoria</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div></div>
    <div className="space-y-2"><label className={labelClass}>Colaboradoras habilitadas</label>
      <div className="border border-neutral-200 bg-white p-3 space-y-2"><div className="flex gap-2 items-center text-xs text-neutral-500"><Users size={16}/> Selecione quem pode realizar este serviço (sem atribuir reservas).</div>
        {staff.filter(s=>s.active || staffIds.includes(s.id)).map(s=><label key={s.id} className="flex gap-2 items-center text-sm"><input type="checkbox" disabled={isReadOnly} checked={staffIds.includes(s.id)} onChange={e=>setStaffIds(old=>e.target.checked?[...old,s.id]:old.filter(id=>id!==s.id))}/>{s.name}</label>)}
      </div></div>
    <div className="space-y-2"><label className={labelClass}>Imagem do Serviço (URL)</label><div className="relative"><Camera size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"/><input className={inputClass} value={imageUrl} onChange={e=>setImageUrl(e.target.value)} disabled={isReadOnly} placeholder="/images/servicos/exemplo.jpg ou https://..." /></div>
    {imageUrl && <img src={imageUrl} alt="Pré-visualização do serviço" className="mt-2 h-44 w-full object-cover border border-neutral-200" />}
    <p className="text-xs text-neutral-400">Carregamento direto de imagens requer um serviço de upload; por agora utiliza um endereço já alojado.</p></div>
  </div>;
});
export default ServiceForm;
