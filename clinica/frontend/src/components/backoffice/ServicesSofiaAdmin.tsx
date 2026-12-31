import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import BackofficeTable, { type Column } from '@/components/backoffice/BackofficeTable';
import { addTreatment, getAllTreatments, getCategories, getStaff, removeTreatment, setTreatmentActive, updateTreatment,
  type Category, type Service, type StaffMember, type NewTreatment } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCatalog } from '@/lib/catalog';
import '@/styles/sofia-services.css';
import {serviceArea,treatmentAreas} from '@/lib/treatment-navigation';

const columns: Column[] = [
  { key: 'name', label: 'Nome' }, { key: 'duration', label: 'Duração (min)' },
  { key: 'priceDisplay', label: 'Preço' }, { key: 'category', label: 'Categoria' }, { key: 'active', label: 'Estado' }
];
export default function ServicesSofiaAdmin() {
  const { session } = useAuth();
  const { reload: reloadCatalog } = useCatalog();
  const token = session?.token ?? '';
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    try {
      setLoading(true);
      const [items, cats, team] = await Promise.all([getAllTreatments(token), getCategories(), getStaff(token)]);
      setServices(items); setCategories(cats); setStaff(team); setError('');
    } catch (e) { const msg=(e as Error).message; setError(msg); toast.error(msg); }
    finally { setLoading(false); }
  }, [token]);
  useEffect(() => { void reload(); }, [reload]);
  const rows = useMemo(() => services.map(s => ({
    ...s, duration: s.durationMinutes, price: s.priceCents / 100,
    priceDisplay: s.priceCents === 0 ? 'Sob consulta' : (s.priceCents / 100).toLocaleString('pt-PT', {style:'currency',currency:'EUR'}),
    category: treatmentAreas.find(area=>area.key===serviceArea(s,categories))?.name ?? categories.find(c=>c.id===s.categoryId)?.name ?? 'Sem categoria'
  })), [services, categories]);
  async function save(data: NewTreatment, id?: string) {
    if (id) await updateTreatment(token, Number(id), data);
    else await addTreatment(token, data);
    await reload();
    reloadCatalog();
  }
  async function setActive(id: string, active: boolean) {
    await setTreatmentActive(token, Number(id), active);
    await reload();
    reloadCatalog();
  }
  async function remove(id: string) {
    await removeTreatment(token, Number(id));
    await reload();
    reloadCatalog();
  }
  if (loading && !services.length) return <div className="flex items-center justify-center h-64 gap-3"><Loader2 className="animate-spin text-[#93714B]"/>A carregar serviços...</div>;
  if (error && !services.length) return <div className="p-6">{error}<button className="ml-4 underline" onClick={()=>void reload()}>Tentar novamente</button></div>;
  return <div className="clinica-services-sofia"><BackofficeTable title="Serviços" type="serviços" columns={columns}
    data={rows} categories={categories} staff={staff} searchPlaceholder="Pesquisar serviços..." onSave={save} onDelete={id=>setActive(id,false)} onReactivate={id=>setActive(id,true)} onRemove={remove}/></div>;
}
