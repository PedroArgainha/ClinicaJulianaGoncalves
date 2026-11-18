import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
const isoDay = (value: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
const time = (value: string) => new Date(value).toLocaleTimeString('pt-PT', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false });
const baseButton = 'clinic-btn';
export default function AgendaPanel() {
  const { session, signOut } = useAuth();
  const [view, setView] = useState<View>('day');
  const today = () => parseDate(isoDay(new Date().toISOString()));
  const [focus, setFocus] = useState(today);
  const panelRef = useRef<HTMLDivElement>(null);
  const [viewportOffset, setViewportOffset] = useState(0);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const measure = () => {
      const parent = panel.parentElement!;
      setViewportOffset(Math.max(0, panel.getBoundingClientRect().top) + parseFloat(getComputedStyle(parent).paddingBottom || '0'));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(panel.parentElement!);
    const sidebar = document.querySelector('.backoffice-sidebar');
    if (sidebar) observer.observe(sidebar);
    window.addEventListener('resize', measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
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
      .catch((e: Error & { status?: number }) => { if (active) { setScheduleError(e.message); if (e.status === 401) signOut(); } })
      .finally(() => { if (active) setScheduleLoading(false); });
    return () => { active = false; };
  }, [session, signOut, rangeFrom, rangeTo, refresh]);


  const listDay = useCallback((date: Date) => bookings.filter(b => isoDay(b.startsAt) === key(date)), [bookings]);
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
    catch (e) { const err = e as Error & { status?: number }; toast.error(err.message); if (err.status === 401) signOut(); }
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

  return <div ref={panelRef} className="clinic-agenda" style={{ height: `calc(100dvh - ${viewportOffset}px)` }}>
    <header className="agenda-header">
      <div className="agenda-title-row">
        <h1 className="clinic-page-heading !mb-0">Agenda geral</h1>
        <button className="clinic-btn !bg-[#93714B] !text-white hover:!bg-[#795a37]" onClick={() => openForm('new')}><Plus size={16}/> Nova marcação</button>
      </div>
      <div className="agenda-navigation-row">
        <div className="clinic-actions">
          <button className={baseButton} aria-label={view === 'day' ? 'Dia anterior' : view === 'week' ? 'Semana anterior' : 'Mês anterior'} onClick={() => move(-1)}><ChevronLeft size={16}/></button>
          <button className={baseButton} onClick={() => setFocus(today())}>Hoje</button>
          <button className={baseButton} aria-label={view === 'day' ? 'Dia seguinte' : view === 'week' ? 'Semana seguinte' : 'Mês seguinte'} onClick={() => move(1)}><ChevronRight size={16}/></button>
          <label className="agenda-date-picker" title="Escolher data">
            <CalendarDays size={16}/><input type="date" aria-label="Escolher data" value={key(focus)} onChange={e => { if (e.target.value) setFocus(parseDate(e.target.value)); }}/>
          </label>
          <h2 className="agenda-range-label">{heading}</h2>
        </div>
        <div className="agenda-view-switch" aria-label="Vista da agenda">
          {([['day','Dia'],['week','Semana'],['month','Mês']] as const).map(([v, label]) => <button key={v} className={`${baseButton} ${view === v ? 'active' : ''}`} aria-pressed={view === v} onClick={() => setView(v)}>{label}</button>)}
        </div>
      </div>
    </header>
    {(loading || scheduleLoading) && <p role="status" className="text-sm text-[#806b51]">A carregar agenda…</p>}
    {(error || scheduleError) && <p role="alert" className="text-sm text-red-700">{error || scheduleError}</p>}
    {!loading && !scheduleLoading && !error && !scheduleError && (view === 'day' || view === 'week') && <AgendaTimeGrid days={days} listDay={listDay} windows={windows} onDay={openDay} onBooking={setSelected} onCreate={(date, hour) => openForm('new', undefined, hour, date)}/>}
    {!loading && !scheduleLoading && !error && !scheduleError && view === 'month' && <div className="agenda-month-scroll">
      <MonthCalendar showNavigation={false} month={focus} onMonthChange={setFocus} today={isoDay(new Date().toISOString())} className="agenda-month" renderDay={(date, cellClass, dayNumber) => {
        const dateValue = parseDate(date);
        const items = listDay(dateValue);
        const closed = windows(dateValue).length === 0;
        return <div className={`${cellClass} agenda-month-cell ${closed ? 'bg-[#FCEDEA]' : 'bg-white'}`} onClick={() => openDay(dateValue)}>
          <button type="button" className="agenda-month-day" aria-label={`Abrir dia ${dateLabel(dateValue)}${closed ? ', encerrado' : ''}`} onClick={e => { e.stopPropagation(); openDay(dateValue); }}>{dayNumber}</button>
          {items.slice(0, 3).map(b => {
            const color = getBookingColor(b.id);
            return <button type="button" key={b.id} data-booking-id={b.id} className="agenda-month-booking" style={{ backgroundColor: color.background, borderColor: color.border, color: color.color }} title={`${time(b.startsAt)} · ${b.customerName} · ${b.treatmentName} · Confirmada`} onClick={e => { e.stopPropagation(); setSelected(b); }}>{time(b.startsAt)} · {b.customerName}</button>;
          })}
          {items.length > 3 && <button type="button" className="mt-1 text-xs underline" onClick={e => { e.stopPropagation(); openDay(dateValue); }}>+{items.length - 3} marcações</button>}
          {closed && <span className="mt-auto pt-1 text-[10px] text-[#8F3D32]">Encerrado</span>}
        </div>;
      }}/>
    </div>}

    <Dialog open={Boolean(selected && !formMode)} onOpenChange={open => { if (!open) setSelected(null); }}>
      <DialogContent className="bg-white"><DialogHeader><DialogTitle className="not-italic">Detalhes da marcação</DialogTitle></DialogHeader>
        {selected && <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div><p className="text-xs uppercase text-[#907044]">Cliente</p><p>{selected.customerName}</p></div>
          <div><p className="text-xs uppercase text-[#907044]">Serviço</p><p>{selected.treatmentName}</p></div>
          <div><p className="text-xs uppercase text-[#907044]">Data</p><p>{parseDate(isoDay(selected.startsAt)).toLocaleDateString('pt-PT')}</p></div>
          <div><p className="text-xs uppercase text-[#907044]">Horário</p><p>{time(selected.startsAt)}–{time(selected.endsAt)}</p></div>
          <div className="col-span-2"><p className="text-xs uppercase text-[#907044]">Contacto</p><p>{[selected.customerEmail, selected.customerPhone].filter(Boolean).join(' · ') || '—'}</p></div>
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
        <DialogFooter><button className={baseButton} onClick={() => setCancelTarget(null)}>Voltar</button><button className="clinic-btn !bg-red-700 !text-white" disabled={busy} onClick={confirmCancel}>{busy ? 'A cancelar…' : 'Confirmar cancelamento'}</button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
