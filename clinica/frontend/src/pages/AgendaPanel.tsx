import { useCallback, useEffect, useMemo, useState } from 'react';
import {createPortal} from 'react-dom';
import {useBackofficeHeader} from '@/lib/backoffice-header';
import { ChevronLeft, ChevronRight, Plus, CalendarDays } from 'lucide-react';
import { toast } from 'sonner';
import { useBookingRange } from '@/hooks/useBookingRange';
import { useAuth } from '@/lib/auth';
import {
  cancelBooking, getAgendaEffective, getClinicEffective,
  type ClinicEffectiveDay, type StaffBooking,
} from '@/lib/api';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

import BookingFormDialog from '@/components/backoffice/BookingFormDialog';
import MonthCalendar from '@/components/backoffice/MonthCalendar';
import AgendaTimeGrid from '@/components/backoffice/AgendaTimeGrid';
import { getBookingColor } from '@/lib/agenda';
import {useMobileBackoffice} from '@/hooks/useMobileBackoffice';
import '@/styles/agenda.css';

type View = 'day' | 'week' | 'month';
type FormMode = 'new' | 'edit';
const zone = 'Europe/Lisbon';
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseDate = (value: string) => new Date(`${value}T12:00:00`);
const shiftDay = (d: Date, n: number) => { const next = new Date(d); next.setDate(next.getDate() + n); return next; };
const monday = (d: Date) => { const result = shiftDay(d, -((d.getDay() + 6) % 7)); result.setHours(0, 0, 0, 0); return result; };
// Os limites do pedido seguem Lisboa, mesmo num navegador com outro fuso.
const lisbonMidnight = (d: Date) => {
  const utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const localHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(new Date(utc)));
  return new Date(utc - localHour * 3600000);
};
const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const isoDay = (value: string) => dayFormatter.format(new Date(value));
const time = (value: string) => new Date(value).toLocaleTimeString('pt-PT', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false });
const baseButton = 'clinic-btn';
const monthMarkerLimit = 30;
export default function AgendaPanel() {
  const { session, endExpiredSession } = useAuth();
  const mobile=useMobileBackoffice();
  const {target:headerTarget}=useBackofficeHeader();
  const [preferredView,setView]=useState<View>('day');
  const view=mobile&&preferredView==='month'?'week':preferredView;
  const today = () => parseDate(isoDay(new Date().toISOString()));
  const [focus, setFocus] = useState(today);
  const [refresh, setRefresh] = useState(0);
  const first = useMemo(() => view === 'month' ? new Date(focus.getFullYear(), focus.getMonth(), 1) : view === 'week' ? monday(focus) : new Date(focus.getFullYear(), focus.getMonth(), focus.getDate()), [focus, view]);
  const last = useMemo(() => view === 'month' ? new Date(focus.getFullYear(), focus.getMonth() + 1, 1) : shiftDay(first, view === 'week' ? 7 : 1), [first, focus, view]);
  const rangeFrom = key(first);
  const rangeTo = key(shiftDay(last, -1));
  const { bookings, loading, error } = useBookingRange(lisbonMidnight(first), lisbonMidnight(last), refresh);
  const [effective, setEffective] = useState<ClinicEffectiveDay[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState('');
  const [selected, setSelected] = useState<StaffBooking | null>(null);
  const [formMode, setFormMode] = useState<FormMode | null>(null);
  const [cancelTarget, setCancelTarget] = useState<StaffBooking | null>(null);
  const [busy, setBusy] = useState(false);
  const [formDate, setFormDate] = useState(key(focus));
  const [preferredTime, setPreferredTime] = useState('');

  useEffect(() => {
    if (!session) return;
    let active = true;
    setScheduleLoading(true); setScheduleError(''); setEffective([]);
    const getEffective = session.role === 'OWNER' ? getClinicEffective : getAgendaEffective;
    getEffective(session.token, rangeFrom, rangeTo)
      .then(days => { if (active) setEffective(days); })
      .catch((e: Error & { status?: number }) => { if (active) { setScheduleError(e.message); if (e.status === 401) endExpiredSession(); } })
      .finally(() => { if (active) setScheduleLoading(false); });
    return () => { active = false; };
  }, [session, endExpiredSession, rangeFrom, rangeTo, refresh]);


  const bookingsByDay=useMemo(()=>{
    const grouped=new Map<string,StaffBooking[]>();
    for(const booking of bookings){const day=isoDay(booking.startsAt);const items=grouped.get(day)??[];items.push(booking);grouped.set(day,items);}
    return grouped;
  },[bookings]);
  const listDay = useCallback((date: Date) => bookingsByDay.get(key(date))??[], [bookingsByDay]);
  const windows = (date: Date) => effective.find(d => d.date === key(date))?.windows ?? [];
  const openForm = (mode: FormMode, booking?: StaffBooking, pickedTime?: string, pickedDate?: Date) => {
    setSelected(null);
    setFormMode(mode);
    setFormDate(booking ? isoDay(booking.startsAt) : key(pickedDate ?? focus));
    if (booking) setSelected(booking);
    setPreferredTime(pickedTime ?? '');
  };
  const closeForm = () => { setFormMode(null); setSelected(null); };
  const confirmCancel = async () => {
    if (!session || !cancelTarget) return;
    setBusy(true);
    try { await cancelBooking(session.token, cancelTarget.id); toast.success('Marcação cancelada.'); setCancelTarget(null); setSelected(null); setRefresh(v => v + 1); }
    catch (e) { const err = e as Error & { status?: number }; toast.error(err.message); if (err.status === 401) endExpiredSession(); }
    finally { setBusy(false); }
  };
  const move = (direction: number) => setFocus(current => {
    const d = new Date(current);
    if (view === 'month') { d.setDate(1); d.setMonth(d.getMonth() + direction); }
    else d.setDate(d.getDate() + direction * (view === 'week' ? 7 : 1));
    return d;
  });
  const dateLabel = (d: Date) => d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/ de /g, ' ');
  const weekEnd = shiftDay(first, 6);
  const heading = view === 'day' ? dateLabel(focus) : view === 'month'
    ? focus.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }).replace(/ de /g, ' ')
    : first.getMonth() === weekEnd.getMonth() && first.getFullYear() === weekEnd.getFullYear()
      ? `${first.getDate()}–${dateLabel(weekEnd)}` : `${dateLabel(first)} – ${dateLabel(weekEnd)}`;
  const days = view === 'day' ? [focus] : Array.from({ length: 7 }, (_, i) => shiftDay(first, i));
  const openDay = (date: Date) => { setFocus(date); setView('day'); };

  return <div className="clinic-agenda">
    {mobile&&headerTarget&&createPortal(<button type="button" className="clinic-btn clinic-btn-primary" onClick={()=>openForm('new')}><Plus size={16}/>Nova marcação</button>,headerTarget)}
    <header className="agenda-header">
      <div className="agenda-title-row">
        <h1 className="clinic-page-heading !mb-0">Agenda geral</h1>
        {mobile?<h2 className="agenda-mobile-range">{heading}</h2>:<button className="clinic-btn !bg-[#93714B] !text-white hover:!bg-[#795a37]" onClick={() => openForm('new')}><Plus size={16}/> Nova marcação</button>}
      </div>
      <div className="agenda-navigation-row">
        <div className="clinic-actions">
          <button className={baseButton} aria-label={view === 'day' ? 'Dia anterior' : view === 'week' ? 'Semana anterior' : 'Mês anterior'} onClick={() => move(-1)}><ChevronLeft size={16}/></button>
          <button className={baseButton} onClick={() => setFocus(today())}>Hoje</button>
          <button className={baseButton} aria-label={view === 'day' ? 'Dia seguinte' : view === 'week' ? 'Semana seguinte' : 'Mês seguinte'} onClick={() => move(1)}><ChevronRight size={16}/></button>
          <label className="agenda-date-picker" title="Escolher data">
            <CalendarDays size={16}/><input type="date" aria-label="Escolher data" value={key(focus)} onChange={e => { if (e.target.value) setFocus(parseDate(e.target.value)); }}/>
          </label>
          {!mobile&&<h2 className="agenda-range-label">{heading}</h2>}
        </div>
        <div className="agenda-view-switch" aria-label="Vista da agenda">
          {([['day','Dia'],['week','Semana'],['month','Mês']] as const).filter(([v])=>!mobile||v!=='month').map(([v, label]) => <button key={v} className={`${baseButton} ${view === v ? 'active' : ''}`} aria-pressed={view === v} onClick={() => setView(v)}>{label}</button>)}
        </div>
      </div>
    </header>
    {(loading || scheduleLoading) && <p role="status" className="text-sm text-[#806b51]">A carregar agenda…</p>}
    {(error || scheduleError) && <p role="alert" className="text-sm text-destructive">{error || scheduleError}</p>}
    {!loading && !scheduleLoading && !error && !scheduleError && (view === 'day' || view === 'week') && <AgendaTimeGrid days={days} listDay={listDay} windows={windows} onDay={openDay} onBooking={setSelected} onCreate={(date, hour) => openForm('new', undefined, hour, date)}/>}
    {!loading && !scheduleLoading && !error && !scheduleError && view === 'month' && <div className="agenda-month-scroll">
      <MonthCalendar showNavigation={false} month={focus} onMonthChange={setFocus} today={isoDay(new Date().toISOString())} className="agenda-month" renderDay={(date, cellClass, dayNumber) => {
        const dateValue = parseDate(date);
        const items = listDay(dateValue);
        const closed = windows(dateValue).length === 0;
        return <button type="button" className={`${cellClass} agenda-month-cell ${closed ? 'bg-destructive-surface' : 'bg-white'}`}
          aria-label={`Abrir dia ${dateLabel(dateValue)}, ${items.length} ${items.length === 1 ? 'marcação' : 'marcações'}${closed ? ', encerrado' : ''}`}
          onClick={() => openDay(dateValue)}>
          <span className="agenda-month-day">{dayNumber}{items.length > 0 && <span className="agenda-month-count">{items.length}</span>}</span>
          <span className="agenda-month-load" aria-hidden="true">
            {items.slice(0, monthMarkerLimit).map(b => {
              const color = getBookingColor(b.id);
              return <span key={b.id} className="agenda-month-marker" style={{ backgroundColor: color.border }}/>;
            })}
          </span>
          {items.length > monthMarkerLimit && <span className="agenda-month-more">+{items.length - monthMarkerLimit}</span>}
          {closed && <span className="mt-auto pt-1 text-[10px] text-destructive">Encerrado</span>}
        </button>;
      }}><p className="border-t border-[#E6D9CA] px-3 py-2 text-xs text-[#88776A]">Cada retângulo representa uma marcação.</p></MonthCalendar>
    </div>}

    <Dialog open={Boolean(selected && !formMode)} onOpenChange={open => { if (!open) setSelected(null); }}>
      <DialogContent className="bg-white font-sans"><DialogHeader><DialogTitle className="not-italic">Detalhes da marcação</DialogTitle></DialogHeader>
        {selected && <div className="mt-6 grid grid-cols-2 gap-5 text-sm text-neutral-600">
          <div><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Cliente</p><p>{selected.customerName}</p></div>
          <div><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Serviço</p><p>{selected.treatmentName}</p></div>
          <div><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Data</p><p>{parseDate(isoDay(selected.startsAt)).toLocaleDateString('pt-PT')}</p></div>
          <div><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Horário</p><p>{time(selected.startsAt)}–{time(selected.endsAt)}</p></div>
          <div className="col-span-2"><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Contacto</p><p>{[selected.customerEmail, selected.customerPhone].filter(Boolean).join(' · ') || '—'}</p></div>
        </div>}
        <DialogFooter>
          <button className={baseButton} onClick={() => { if (selected) setCancelTarget(selected); }}>Cancelar reserva</button>
          <button className="clinic-btn !bg-[#93714B] !text-white" onClick={() => { if (selected) openForm('edit', selected); }}>Editar reserva</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {formMode && <BookingFormDialog mode={formMode} booking={selected ?? undefined} initialDate={formDate} preferredTime={preferredTime} onClose={closeForm} onSaved={() => { closeForm(); setRefresh(v => v + 1); }}/>}

    <Dialog open={cancelTarget !== null} onOpenChange={open => { if (!open && !busy) setCancelTarget(null); }}>
      <DialogContent className="bg-white"><DialogHeader><DialogTitle>Cancelar reserva?</DialogTitle><DialogDescription>Esta operação cancela a marcação de {cancelTarget?.customerName} e liberta o horário.</DialogDescription></DialogHeader>
        <DialogFooter><button className={baseButton} onClick={() => setCancelTarget(null)}>Voltar</button><button className="clinic-btn !bg-destructive !text-destructive-foreground" disabled={busy} onClick={confirmCancel}>{busy ? 'A cancelar…' : 'Confirmar cancelamento'}</button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
