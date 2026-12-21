import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Pencil, Search, SlidersHorizontal, XCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { cancelBooking, getReservationsPage, type StaffBooking } from '@/lib/api';
import { useBookingUpdates } from '@/lib/booking-updates';
import {todayISO,parseDay} from '@/lib/format';
import BookingFormDialog from '@/components/backoffice/BookingFormDialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const localDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const localDay = (iso: string) => new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
const dateTime = (iso: string) => new Date(iso).toLocaleString('pt-PT', {timeZone:'Europe/Lisbon',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
function boundary(value: string, nextDay = false) {
  const date = new Date(`${value}T00:00:00Z`);
  if (nextDay) date.setUTCDate(date.getUTCDate() + 1);
  const offset = Number(new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Lisbon',hour:'2-digit',hourCycle:'h23'}).format(date));
  return new Date(date.getTime() - offset * 3600000).toISOString();
}

function monthAfter(value:string){
  const d=parseDay(value),first=new Date(d.getFullYear(),d.getMonth()+1,1);
  const last=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  return localDate(new Date(first.getFullYear(),first.getMonth(),Math.min(d.getDate(),last)));
}

export default function ReservationsPanel() {
  const {session, endExpiredSession} = useAuth();
  const {markViewed,lastViewed} = useBookingUpdates();
  const previousVisit=useRef(lastViewed());
  const snapshot=useRef<string|null>(null);
  const today=todayISO(),limit=monthAfter(today);
  const [fromDate,setFromDate]=useState(today);
  const [toDate,setToDate]=useState(limit);
  const [search,setSearch]=useState('');
  const [query,setQuery]=useState('');
  const [sort,setSort]=useState<'asc'|'desc'>('desc');
  const [page,setPage]=useState(0);
  const [hasNext,setHasNext]=useState(false);
  const [showFilters,setShowFilters]=useState(false);
  const [cancel,setCancel]=useState<StaffBooking|null>(null);
  const [editing,setEditing]=useState<StaffBooking|null>(null);
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  const [bookings,setBookings]=useState<StaffBooking[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const range=useMemo(()=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(fromDate)||!/^\d{4}-\d{2}-\d{2}$/.test(toDate)||fromDate>toDate||fromDate<today||toDate>limit)return null;
    return {from:boundary(fromDate),to:boundary(toDate,true)};
  },[fromDate,toDate,today,limit]);
  const resetPage=()=>{snapshot.current=null;setPage(0);};
  const refresh=()=>{resetPage();setReload(value=>value+1);};
  useEffect(()=>{
    const timer=setTimeout(()=>{if(query!==search){snapshot.current=null;setPage(0);setQuery(search);}},250);
    return()=>clearTimeout(timer);
  },[search,query]);
  useEffect(()=>{
    if(fromDate<today){setFromDate(today);snapshot.current=null;setPage(0);}
    if(toDate>limit){setToDate(limit);snapshot.current=null;setPage(0);}
  },[today,limit,fromDate,toDate]);
  useEffect(()=>{
    if(!session||!range){setLoading(false);return;}
    let active=true;setLoading(true);setError('');
    getReservationsPage(session.token,{...range,page,order:sort,search:query,asOf:snapshot.current??undefined})
      .then(result=>{if(active){snapshot.current=result.asOf;setBookings(result.items);setHasNext(result.hasNext);markViewed(result.asOf);}})
      .catch(cause=>{if(active){setError((cause as Error).message);if((cause as {status?:number}).status===401)endExpiredSession();}})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[session,range,page,query,sort,reload,markViewed,endExpiredSession]);
  const isNew=(b:StaffBooking)=>Boolean(b.createdAt&&(!previousVisit.current||Date.parse(b.createdAt)>=Date.parse(previousVisit.current)));

  async function confirmCancel() {
    if (!cancel || !session) return;
    setBusy(true);
    try {
      await cancelBooking(session.token,cancel.id);
      toast.success('Marcação cancelada'); setCancel(null); refresh();
      window.dispatchEvent(new Event('clinica:bookings-changed'));
    } catch (cause) {
      toast.error((cause as Error).message);
      if ((cause as {status?:number}).status === 401) endExpiredSession();
    } finally { setBusy(false); }
  }

  return <div className="clinic-reservations">
    <h1 className="clinic-page-heading">Marcações</h1>
    <div className="clinic-topbar">
      <div className="reservations-search"><Search aria-hidden="true" size={16}/><input className="clinic-control" placeholder="Pesquisar marcações…" aria-label="Pesquisar marcações" value={search} maxLength={200} onChange={e => setSearch(e.target.value)}/></div>
      <div className="clinic-actions">
        <button className={`clinic-btn ${showFilters?'active':''}`} onClick={() => setShowFilters(x => !x)}><SlidersHorizontal size={16}/><span>Filtros</span></button>
        <button className="clinic-btn" onClick={() => {resetPage();setSort(x => x === 'asc'?'desc':'asc');}}><ArrowUpDown size={16}/><span>{sort === 'asc'?'Mais antigas':'Mais recentes'}</span></button>
      </div>
    </div>
    {showFilters && <div className="mb-5 flex flex-wrap items-end gap-3 border border-[#e3d7c6] bg-[#faf7f2] p-4">
      <label className="flex flex-col gap-1 text-xs text-[#795a37]">De<input className="clinic-control" type="date" min={today} max={toDate||limit} value={fromDate} onChange={e => {resetPage();setFromDate(e.target.value);}}/></label>
      <label className="flex flex-col gap-1 text-xs text-[#795a37]">Até<input className="clinic-control" type="date" min={fromDate||today} max={limit} value={toDate} onChange={e => {resetPage();setToDate(e.target.value);}}/></label>
      <button className="clinic-btn" onClick={() => {resetPage();setFromDate(today);setToDate(limit);setSearch('');}}>Limpar filtros</button>
    </div>}
    {!range && <p role="alert" className="mb-4 text-destructive text-sm">Escolha um período entre hoje e o mesmo dia do próximo mês.</p>}
    {error && <p role="alert" className="mb-4 text-destructive text-sm">{error}</p>}
    <div className="clinic-table-wrap"><table className="clinic-table"><thead><tr><th>Data e hora</th><th>Serviço</th><th>Cliente</th><th>Contacto</th><th>Ações</th></tr></thead>
      <tbody>{!loading && !error && range && bookings.map(b => <tr key={b.id} className={isNew(b)?'reservation-new':undefined} data-new={isNew(b)}>
        <td className="whitespace-nowrap">{dateTime(b.startsAt)}</td><td>{b.treatmentName}</td><td>{b.customerName}{isNew(b)&&<span className="sr-only"> — Nova desde a última consulta</span>}</td><td>{b.customerEmail||b.customerPhone||'—'}</td>
        <td><div className="reservation-actions">
          <button type="button" className="reservation-action" title="Editar reserva" aria-label={`Editar reserva de ${b.customerName}`} onClick={() => setEditing(b)}><Pencil size={16}/></button>
          <button type="button" className="reservation-action" title="Cancelar reserva" aria-label={`Cancelar reserva de ${b.customerName}`} onClick={() => setCancel(b)}><XCircle size={16}/></button>
        </div></td>
      </tr>)}</tbody></table>
      {loading && <div className="clinic-empty">A carregar marcações…</div>}
      {!loading && !error && range && bookings.length === 0 && <div className="clinic-empty">Nenhuma marcação encontrada neste período.</div>}
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-[#806b51]">Página {page+1} · {loading?'A carregar…':`${bookings.length} reservas nesta página`}</p>
      <div className="flex gap-2"><button type="button" className="clinic-btn" aria-label="Página anterior" disabled={loading||page===0||!!error||!range} onClick={()=>setPage(value=>value-1)}><ChevronLeft size={16}/></button><button type="button" className="clinic-btn" aria-label="Página seguinte" disabled={loading||!hasNext||!!error||!range} onClick={()=>setPage(value=>value+1)}><ChevronRight size={16}/></button></div>
    </div>
    {editing && <BookingFormDialog key={editing.id} mode="edit" booking={editing} initialDate={localDay(editing.startsAt)} onClose={() => setEditing(null)} onSaved={() => {setEditing(null);refresh();}}/>}
    <Dialog open={cancel !== null} onOpenChange={open => {if (!open && !busy) setCancel(null);}}>
      <DialogContent className="bg-white border-[#E6D9CA]">
        <DialogHeader><DialogTitle className="!font-sans !not-italic text-[#302820]">Cancelar reserva?</DialogTitle>
          <DialogDescription>{cancel && `${cancel.customerName} · ${cancel.treatmentName} · ${dateTime(cancel.startsAt)}`}. O horário ficará novamente disponível.</DialogDescription>
        </DialogHeader>
        <DialogFooter><button className="clinic-btn" disabled={busy} onClick={() => setCancel(null)}>Voltar</button><button className="clinic-btn clinic-btn-primary" disabled={busy} onClick={confirmCancel}>{busy?'A cancelar…':'Confirmar cancelamento'}</button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
