import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/backoffice/ui/dialog';
import MonthCalendar from '@/components/backoffice/MonthCalendar';
import BookingNotifications from '@/components/backoffice/BookingNotifications';
import { useAuth } from '@/lib/auth';
import {
  getClinicEffective, resetClinicOverride, saveClinicOverrides, getSchedulePeople, getStaffAbsences, createStaffAbsence, deleteStaffAbsence, type SchedulePerson, type StaffAbsence,
  type ClinicEffectiveDay, type ClinicTimeWindow,
} from '@/lib/api';

const formatDate = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
const toDate = (value: string) => new Date(`${value}T12:00:00`);
const addDays = (value: string, amount: number) => { const date = toDate(value); date.setDate(date.getDate() + amount); return formatDate(date); };
const shortTime = (value: string) => value.slice(0, 5);
const longDate = (value: string) => toDate(value).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
const input = 'h-10 w-full border border-[#D9C9B7] bg-white px-3 text-sm text-[#211D19] focus:border-[#93714B] focus:outline-none';
const button = 'inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 border border-[rgba(147,113,75,0.2)] bg-white px-4 py-[0.55rem] text-[0.78rem] font-medium tracking-[0.02em] text-[#93714B] transition-all hover:border-[#93714B] hover:bg-[rgba(147,113,75,0.05)] disabled:cursor-not-allowed disabled:opacity-50';
const primary = 'inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 bg-[#93714B] px-4 py-[0.55rem] text-[0.78rem] font-medium tracking-[0.02em] text-white transition-all hover:bg-[#795A37] disabled:cursor-not-allowed disabled:opacity-50';

function cloneWindows(windows: ClinicTimeWindow[]) {
  return windows.map(window => ({ start: shortTime(window.start), end: shortTime(window.end) }));
}

function validate(windows: ClinicTimeWindow[]) {
  if (!windows.length) throw new Error('Adicione pelo menos um intervalo ou escolha encerrar o dia.');
  const sorted = [...windows].sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i].start;
    const end = sorted[i].end;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) || start >= end || (i > 0 && start < sorted[i - 1].end)) {
      throw new Error('Verifique as horas: os intervalos devem ser válidos e não podem sobrepor-se.');
    }
  }
  return sorted;
}

function TimeWindows({ windows, onChange }: { windows: ClinicTimeWindow[]; onChange: (value: ClinicTimeWindow[]) => void }) {
  return <div className="space-y-3">
    {windows.map((window, index) => <div className="flex flex-wrap items-center gap-2" key={index}>
      <input aria-label="Hora de abertura" type="time" className={`${input} !w-32`} value={shortTime(window.start)} onChange={event => onChange(windows.map((item, i) => i === index ? { ...item, start: event.target.value } : item))}/>
      <span className="text-sm text-[#795A37]">às</span>
      <input aria-label="Hora de fecho" type="time" className={`${input} !w-32`} value={shortTime(window.end)} onChange={event => onChange(windows.map((item, i) => i === index ? { ...item, end: event.target.value } : item))}/>
      <button type="button" className={button} onClick={() => onChange(windows.filter((_, i) => i !== index))}>Remover</button>
    </div>)}
    <button type="button" className="text-sm font-medium text-[#795A37] underline underline-offset-4" onClick={() => onChange([...windows, { start: '15:00', end: '18:00' }])}>+ Adicionar intervalo</button>
  </div>;
}

export default function ClinicHours() {
  const [notificationsOpen,setNotificationsOpen]=useState(false);
  const { session, endExpiredSession } = useAuth();
  const token = session?.token ?? '';
  const authenticated = !!session;
  const requestId = useRef(0);
  const [people,setPeople]=useState<SchedulePerson[]>([]);
  const [absences,setAbsences]=useState<StaffAbsence[]>([]);
  const [absenceOpen,setAbsenceOpen]=useState(false);
  const [absenceDate,setAbsenceDate]=useState(formatDate(new Date()));
  const [personId,setPersonId]=useState('');
  const [allDay,setAllDay]=useState(true);
  const [absenceStart,setAbsenceStart]=useState('10:00');
  const [absenceEnd,setAbsenceEnd]=useState('13:00');
  const [absenceError,setAbsenceError]=useState('');
  const today = formatDate(new Date());
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [days, setDays] = useState<ClinicEffectiveDay[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<'default' | 'closed' | 'custom'>('default');
  const [windows, setWindows] = useState<ClinicTimeWindow[]>([]);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [periodStart, setPeriodStart] = useState(today);
  const [periodEnd, setPeriodEnd] = useState(today);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [periodError, setPeriodError] = useState('');

  const load = useCallback(async () => {
    if (!authenticated) { setLoading(false); return; }
    const current = ++requestId.current;
    setLoading(true);
    const from = formatDate(new Date(month.getFullYear(), month.getMonth(), 1));
    const to = formatDate(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    try {
      const [calendar, team, away] = await Promise.all([getClinicEffective(token, from, to), getSchedulePeople(), getStaffAbsences(from,to)]);
      if(current !== requestId.current)return;
      setDays(calendar);setPeople(team);setAbsences(away);
      setError('');
    } catch (cause) {
      if(current !== requestId.current)return;
      if ((cause as { status?: number }).status === 401) endExpiredSession();
      setError((cause as Error).message);
    } finally {
      if(current === requestId.current)setLoading(false);
    }
  }, [month, endExpiredSession, token, authenticated]);

  useEffect(() => { void load(); }, [load]);

  const daysByDate = useMemo(() => new Map(days.map(day => [day.date, day])), [days]);

  const selectedDay = selected ? daysByDate.get(selected) : undefined;
  const selectDay = (date: string) => {
    const day = daysByDate.get(date);
    setSelected(date);
    setMode(!day?.overridden ? 'default' : day.windows.length ? 'custom' : 'closed');
    setWindows(day?.windows.length ? cloneWindows(day.windows) : [{ start: '10:00', end: '13:00' }]);
    setDialogError('');
  };

  async function saveSelected() {
    if (!authenticated || !selected) return;
    setSaving(true);
    setDialogError('');
    try {
      if (mode === 'default') {
        await resetClinicOverride(token, selected);
        toast.success('Horário habitual reposto.');
      } else {
        const finalWindows = mode === 'closed' ? [] : validate(windows);
        await saveClinicOverrides(token, [{ date: selected, windows: finalWindows }]);
        toast.success(mode === 'closed' ? 'Dia encerrado.' : 'Horário especial guardado.');
      }
      setSelected(null);
      await load();
    } catch (cause) {
      setDialogError((cause as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function resetSelected() {
    if (!authenticated || !selected) return;
    setSaving(true);
    setDialogError('');
    try {
      await resetClinicOverride(token, selected);
      toast.success('Horário habitual reposto.');
      setSelected(null);
      await load();
    } catch (cause) {
      setDialogError((cause as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function closePeriod() {
    if (!authenticated) return;
    setSaving(true);
    setPeriodError('');
    try {
      if (!periodStart || !periodEnd || periodEnd < periodStart) throw new Error('A data final não pode ser anterior à data inicial.');
      const total = Math.round((toDate(periodEnd).getTime() - toDate(periodStart).getTime()) / 86400000) + 1;
      if (total > 366) throw new Error('O período não pode ultrapassar 366 dias.');
      const changes = Array.from({ length: total }, (_, index) => ({ date: addDays(periodStart, index), windows: [] }));
      await saveClinicOverrides(token, changes);
      toast.success(total === 1 ? 'Dia encerrado.' : `${total} dias encerrados.`);
      setPeriodOpen(false);
      await load();
    } catch (cause) {
      setPeriodError((cause as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function openAbsence(date: string) {
    setAbsenceDate(date);setPersonId(people[0]?String(people[0].id):'');setAllDay(true);setAbsenceError('');setAbsenceOpen(true);
  }
  async function saveAbsence() {
    setSaving(true);setAbsenceError('');
    try {
      await createStaffAbsence({staffId:Number(personId),date:absenceDate,start:allDay?'00:00':absenceStart,end:allDay?'23:59':absenceEnd});
      setAbsenceOpen(false);toast.success('Ausência guardada.');await load();
    }catch(cause){setAbsenceError((cause as Error).message);}finally{setSaving(false);}
  }
  async function removeAbsence(id:number) {
    setSaving(true);setDialogError('');
    try{await deleteStaffAbsence(id);toast.success('Ausência removida.');await load();}catch(cause){setDialogError((cause as Error).message);}finally{setSaving(false);}
  }

  return <div className="w-full pb-12">
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="clinic-page-heading">Horários</h1>
        <p className="text-sm text-[#88776A]">Selecione um dia para alterar o horário de funcionamento.</p>
      </div>
      <div className="flex flex-wrap gap-2"><button type="button" className={button} onClick={()=>setNotificationsOpen(true)}><Bell size={16}/>Receber notificações</button><button type="button" className={button} disabled={loading || !people.length} onClick={()=>openAbsence(today)}>Ausência de colaboradora</button><button type="button" className={button} onClick={() => { setPeriodError(''); setPeriodStart(today); setPeriodEnd(today); setPeriodOpen(true); }}>Encerrar período</button></div>
    </header>

    <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto border-[#E6D9CA] bg-white">
        <DialogHeader><DialogTitle>Receber notificações</DialogTitle><DialogDescription>Ative os avisos de novas marcações neste dispositivo.</DialogDescription></DialogHeader>
        <BookingNotifications/>
      </DialogContent>
    </Dialog>
    {error && <p role="alert" className="mb-4 border border-destructive-border bg-destructive-surface p-3 text-sm text-destructive">{error}</p>}
    <MonthCalendar month={month} onMonthChange={setMonth} today={today} renderDay={(date, cellClass, dayNumber) => {
          const schedule = daysByDate.get(date);
          const closed = schedule?.windows.length === 0;
          const special = schedule?.overridden;
          const hours = schedule?.windows.map(window => `${shortTime(window.start)}–${shortTime(window.end)}`).join(', ') ?? '';
          const label = !schedule ? '' : closed ? 'Encerrado' : special ? `Horário especial · ${hours}` : `Horário habitual · ${hours}`;
          const cellColor = closed
            ? 'bg-destructive-surface hover:bg-destructive-border/35'
            : special
              ? 'bg-[#FFF6E7] hover:bg-[#FDEED6]'
              : 'bg-white hover:bg-[#F7F3EE]';
          return <button key={date} type="button" disabled={loading || !schedule} onClick={() => selectDay(date)} aria-label={`${longDate(date)}${label ? `, ${label}` : ''}`} className={`${cellClass} ${cellColor}`}>
            {dayNumber}
            {absences.some(a=>a.date===date) && <span className="text-left text-[10px] text-[#795A37]">Ausências · {absences.filter(a=>a.date===date).map(a=>a.staffName).filter((name,index,names)=>names.indexOf(name)===index).join(', ')}</span>}
            {(closed || special) && <span className={`mt-auto line-clamp-2 text-left text-[10px] font-medium leading-tight sm:text-xs ${closed ? 'text-destructive' : 'text-[#795A37]'}`}>{closed ? 'Encerrado' : `Especial · ${hours}`}</span>}
          </button>;
        }}>
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E6D9CA] px-4 py-3 text-xs text-[#75685C] sm:px-5">
        <span className="flex items-center gap-2"><i className="h-3 w-3 border border-[#93714B] bg-[#93714B]"/>Hoje</span>
        <span className="flex items-center gap-2"><i className="h-3 w-3 border border-[#c8a26c] bg-[#FFF6E7]"/>Horário especial</span>
        <span className="flex items-center gap-2"><i className="h-3 w-3 border border-destructive-border bg-destructive-surface"/>Encerrado</span>
        <span className="flex items-center gap-2"><i className="h-3 w-3 border border-[#E6D9CA] bg-white"/>Horário habitual</span>
      </div>
      {loading && <p className="border-t border-[#E6D9CA] px-4 py-2 text-xs text-[#88776A]">A carregar calendário…</p>}
    </MonthCalendar>

    <Dialog open={selected !== null} onOpenChange={open => { if (!open && !saving) setSelected(null); }}>
      <DialogContent className="max-h-[88vh] overflow-y-auto border-[#E6D9CA] bg-white">
        <DialogHeader>
          <DialogTitle className="!font-sans !text-xl !not-italic !text-[#1F1C19]">Alterar horário</DialogTitle>
          <DialogDescription className="capitalize">{selected ? longDate(selected) : ''}. Horário efetivo: {selectedDay?.windows.length ? selectedDay.windows.map(window => `${shortTime(window.start)}–${shortTime(window.end)}`).join(', ') : 'Encerrado'}.</DialogDescription>
        </DialogHeader>
        <div className="mt-5 space-y-4">
          <label className="flex cursor-pointer items-center gap-3 text-sm"><input type="radio" checked={mode === 'default'} onChange={() => setMode('default')} className="accent-[#93714B]"/>{selectedDay?.overridden ? 'Repor horário habitual' : 'Manter horário habitual'}</label>
          <label className="flex cursor-pointer items-center gap-3 text-sm"><input type="radio" checked={mode === 'closed'} onChange={() => setMode('closed')} className="accent-[#93714B]"/>Encerrar o dia inteiro</label>
          <label className="flex cursor-pointer items-center gap-3 text-sm"><input type="radio" checked={mode === 'custom'} onChange={() => { if (!windows.length) setWindows([{ start: '10:00', end: '13:00' }]); setMode('custom'); }} className="accent-[#93714B]"/>Definir horário especial</label>
          {mode === 'custom' && <TimeWindows windows={windows} onChange={setWindows}/>}
          {dialogError && <p role="alert" className="border border-destructive-border bg-destructive-surface p-3 text-sm text-destructive">{dialogError}</p>}
        </div>
        <section className="mt-6 border-t border-[#E6D9CA] pt-4">
          <h3 className="mb-3 text-xs uppercase tracking-wider text-[#88776A]">Ausências de colaboradoras</h3>
          {absences.filter(a=>a.date===selected).map(a=><div key={a.id} className="mb-2 flex items-center justify-between gap-3 text-sm text-[#68615A]"><span>{a.staffName} · {a.start.slice(0,5)==='00:00' && a.end.slice(0,5)==='23:59'?'Dia inteiro':`${shortTime(a.start)}–${shortTime(a.end)}`}</span><button type="button" className={button} disabled={saving} onClick={()=>removeAbsence(a.id)}>Remover</button></div>)}
          <button type="button" className={button} disabled={saving || !people.length} onClick={()=>{if(selected)openAbsence(selected);}}>Adicionar ausência</button>
        </section>
        <DialogFooter>
          <button type="button" className={button} disabled={saving} onClick={() => setSelected(null)}>Cancelar</button>
          {selectedDay?.overridden && <button type="button" className={button} disabled={saving} onClick={resetSelected}><RotateCcw size={15}/>Repor horário habitual</button>}
          <button type="button" className={primary} disabled={saving} onClick={saveSelected}><Save size={15}/>{saving ? 'A guardar…' : 'Guardar'}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={absenceOpen} onOpenChange={open=>{if(!saving)setAbsenceOpen(open);}}>
      <DialogContent className="border-[#E6D9CA] bg-white">
        <DialogHeader><DialogTitle className="!font-sans !text-xl !not-italic !text-[#1F1C19]">Ausência de colaboradora</DialogTitle><DialogDescription>A disponibilidade dos serviços será ajustada.</DialogDescription></DialogHeader>
        <div className="mt-5 space-y-4 text-sm text-[#68615A]">
          <label htmlFor="absence-person" className="block space-y-1">Colaboradora<select id="absence-person" aria-label="Colaboradora" className={input} value={personId} onChange={e=>setPersonId(e.target.value)}>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="block space-y-1">Dia<input className={input} type="date" value={absenceDate} onChange={e=>setAbsenceDate(e.target.value)}/></label>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#93714B]" checked={allDay} onChange={e=>setAllDay(e.target.checked)}/>Dia inteiro</label>
          {!allDay && <div className="grid grid-cols-2 gap-3"><label>Das<input className={input} type="time" value={absenceStart} onChange={e=>setAbsenceStart(e.target.value)}/></label><label>Às<input className={input} type="time" value={absenceEnd} onChange={e=>setAbsenceEnd(e.target.value)}/></label></div>}
          {absenceError && <p role="alert">{absenceError}</p>}
        </div>
        <DialogFooter><button type="button" className={button} disabled={saving} onClick={()=>setAbsenceOpen(false)}>Cancelar</button><button type="button" className={primary} disabled={saving || !personId || !absenceDate} onClick={saveAbsence}>{saving?'A guardar…':'Guardar ausência'}</button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={periodOpen} onOpenChange={open => { if (!open && !saving) setPeriodOpen(false); }}>
      <DialogContent className="border-[#E6D9CA] bg-white">
        <DialogHeader>
          <DialogTitle className="!font-sans !text-xl !not-italic !text-[#1F1C19]">Encerrar período</DialogTitle>
          <DialogDescription>As datas selecionadas ficam encerradas. Reservas existentes incompatíveis impedem a operação.</DialogDescription>
        </DialogHeader>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">Data inicial<input type="date" className={input} value={periodStart} onChange={event => setPeriodStart(event.target.value)}/></label>
          <label className="space-y-1 text-sm">Data final<input type="date" className={input} value={periodEnd} min={periodStart} onChange={event => setPeriodEnd(event.target.value)}/></label>
        </div>
        {periodError && <p role="alert" className="mt-4 border border-destructive-border bg-destructive-surface p-3 text-sm text-destructive">{periodError}</p>}
        <DialogFooter>
          <button type="button" className={button} disabled={saving} onClick={() => setPeriodOpen(false)}>Cancelar</button>
          <button type="button" className={primary} disabled={saving} onClick={closePeriod}><Save size={15}/>{saving ? 'A guardar…' : 'Confirmar encerramento'}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
