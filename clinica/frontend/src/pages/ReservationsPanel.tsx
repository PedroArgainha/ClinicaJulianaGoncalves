import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Pencil, Search, SlidersHorizontal, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { cancelBooking, getBookingsRange, type StaffBooking } from '@/lib/api';
import { useBookingUpdates } from '@/lib/booking-updates';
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

export default function ReservationsPanel() {
  const {session, signOut} = useAuth();
  const {capture, markViewed} = useBookingUpdates();
  const today = new Date();
  const [fromDate, setFromDate] = useState(() => localDate(new Date(today.getFullYear(),today.getMonth(),1)));
  const [toDate, setToDate] = useState(() => localDate(new Date(today.getFullYear(),today.getMonth()+2,0)));
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'asc'|'desc'>('asc');
  const [showFilters, setShowFilters] = useState(false);
  const [cancel, setCancel] = useState<StaffBooking|null>(null);
  const [editing, setEditing] = useState<StaffBooking|null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [bookings, setBookings] = useState<StaffBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const range = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate) || fromDate > toDate) return null;
    const from = boundary(fromDate), to = boundary(toDate, true);
    return Date.parse(to) - Date.parse(from) <= 370 * 86400000 ? {from,to} : null;
  }, [fromDate,toDate]);

  useEffect(() => {
    if (!session || !range) { setLoading(false); return; }
    let active = true;
    setLoading(true); setError('');
    const load = async () => {
      // Capturar a referência antes de carregar a lista: novas entradas posteriores continuam por ler.
      const snapshot = await capture().catch(() => null);
      if (!active) return;
      try {
        const items = await getBookingsRange(session.token, range.from, range.to);
        if (active) { setBookings(items); if (snapshot) markViewed(snapshot.asOf); }
      } catch (cause) {
        if (active) {
          setError((cause as Error).message);
          if ((cause as {status?:number}).status === 401) signOut();
        }
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [session, range, reload, capture, markViewed, signOut]);

  const filtered = useMemo(() => bookings.filter(b => {
    const day = localDay(b.startsAt);
    return day >= fromDate && day <= toDate && `${b.customerName} ${b.treatmentName} ${b.customerEmail??''} ${b.customerPhone??''}`.toLocaleLowerCase('pt-PT').includes(search.toLocaleLowerCase('pt-PT'));
  }).sort((a,b) => sort === 'asc' ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt)), [bookings,fromDate,toDate,search,sort]);

  async function confirmCancel() {
    if (!cancel || !session) return;
    setBusy(true);
    try {
      await cancelBooking(session.token,cancel.id);
      toast.success('Marcação cancelada'); setCancel(null); setReload(x => x + 1);
      window.dispatchEvent(new Event('clinica:bookings-changed'));
    } catch (cause) {
      toast.error((cause as Error).message);
      if ((cause as {status?:number}).status === 401) signOut();
    } finally { setBusy(false); }
  }

  return <div className="clinic-reservations">
    <h1 className="clinic-page-heading">Marcações</h1>
    <div className="clinic-topbar">
      <div className="reservations-search"><Search aria-hidden="true" size={16}/><input className="clinic-control" placeholder="Pesquisar marcações…" aria-label="Pesquisar marcações" value={search} onChange={e => setSearch(e.target.value)}/></div>
      <div className="clinic-actions">
        <button className={`clinic-btn ${showFilters?'active':''}`} onClick={() => setShowFilters(x => !x)}><SlidersHorizontal size={16}/> Filtros</button>
        <button className="clinic-btn" onClick={() => setSort(x => x === 'asc'?'desc':'asc')}><ArrowUpDown size={16}/> {sort === 'asc'?'Mais antigas':'Mais recentes'}</button>
      </div>
    </div>
    {showFilters && <div className="mb-5 flex flex-wrap items-end gap-3 border border-[#e3d7c6] bg-[#faf7f2] p-4">
      <label className="flex flex-col gap-1 text-xs text-[#795a37]">De<input className="clinic-control" type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}/></label>
      <label className="flex flex-col gap-1 text-xs text-[#795a37]">Até<input className="clinic-control" type="date" value={toDate} onChange={e => setToDate(e.target.value)}/></label>
      <button className="clinic-btn" onClick={() => {setFromDate(localDate(new Date(today.getFullYear(),today.getMonth(),1)));setToDate(localDate(new Date(today.getFullYear(),today.getMonth()+2,0)));setSearch('');}}>Limpar filtros</button>
    </div>}
    {!range && <p role="alert" className="mb-4 text-red-700 text-sm">Verifique as datas do filtro (máximo 370 dias).</p>}
    {error && <p role="alert" className="mb-4 text-red-700 text-sm">{error}</p>}
    <div className="clinic-table-wrap"><table className="clinic-table"><thead><tr><th>Data e hora</th><th>Serviço</th><th>Cliente</th><th>Contacto</th><th>Ações</th></tr></thead>
      <tbody>{!loading && range && filtered.map(b => <tr key={b.id}>
        <td className="whitespace-nowrap">{dateTime(b.startsAt)}</td><td>{b.treatmentName}</td><td>{b.customerName}</td><td>{b.customerEmail||b.customerPhone||'—'}</td>
        <td><div className="reservation-actions">
          <button type="button" className="reservation-action" title="Editar reserva" aria-label={`Editar reserva de ${b.customerName}`} onClick={() => setEditing(b)}><Pencil size={16}/></button>
          <button type="button" className="reservation-action" title="Cancelar reserva" aria-label={`Cancelar reserva de ${b.customerName}`} onClick={() => setCancel(b)}><XCircle size={16}/></button>
        </div></td>
      </tr>)}</tbody></table>
      {loading && <div className="clinic-empty">A carregar marcações…</div>}
      {!loading && !error && range && filtered.length === 0 && <div className="clinic-empty">Nenhuma marcação encontrada neste período.</div>}
    </div>
    <p className="mt-3 text-xs text-[#806b51]">{filtered.length} marcação(ões) neste filtro. A lista apresenta apenas reservas confirmadas.</p>
    {editing && <BookingFormDialog key={editing.id} mode="edit" booking={editing} initialDate={localDay(editing.startsAt)} onClose={() => setEditing(null)} onSaved={() => {setEditing(null);setReload(x => x + 1);}}/>}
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
