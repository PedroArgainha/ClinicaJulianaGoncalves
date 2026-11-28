import {useLayoutEffect,useRef} from 'react';
import type { ClinicTimeWindow, StaffBooking } from '@/lib/api';
import { getBookingColor, rangeLayout } from '@/lib/agenda';
import { calendarDate } from './MonthCalendar';

const timeFormatter = new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hour12: false });
const time = (iso: string) => timeFormatter.format(new Date(iso));
const minutes = (value: string) => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };
const label = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const minuteHeight = 38 / 30;

/** Grelha comum a Dia e Semana, com um único scroll e cabeçalhos fixos. */
export default function AgendaTimeGrid({ days, listDay, windows, onDay, onBooking, onCreate }: {
  days: Date[];
  listDay: (day: Date) => StaffBooking[];
  windows: (day: Date) => ClinicTimeWindow[];
  onDay: (day: Date) => void;
  onBooking: (booking: StaffBooking) => void;
  onCreate: (day: Date, time: string) => void;
}) {
  const scrollRef=useRef<HTMLDivElement>(null);
  const rangeRef=useRef<HTMLInputElement>(null);
  const syncHorizontal=(scroll:HTMLDivElement)=>{
    const range=rangeRef.current;if(!range)return;
    const max=Math.max(0,scroll.scrollWidth-scroll.clientWidth);
    range.max=String(Math.max(1,max));range.value=String(scroll.scrollLeft);range.disabled=max===0;
    range.setAttribute('aria-valuetext',`${Math.round(max?scroll.scrollLeft/max*100:0)}% da semana`);
  };
  useLayoutEffect(()=>{
    const scroll=scrollRef.current;if(!scroll||days.length===1)return;
    let frame=0;
    const measure=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;syncHorizontal(scroll);});};
    const observer=new ResizeObserver(measure);observer.observe(scroll);if(scroll.firstElementChild)observer.observe(scroll.firstElementChild);
    scroll.addEventListener('scroll',measure,{passive:true});measure();
    return()=>{observer.disconnect();scroll.removeEventListener('scroll',measure);cancelAnimationFrame(frame);};
  },[days.length]);
  const data = days.map(day => ({ day, bookings: listDay(day), windows: windows(day) }));
  const isDayView = days.length === 1;
  const isWeekend = days[0].getDay() === 0 || days[0].getDay() === 6;
  const baseStart = isDayView && !isWeekend ? 600 : 540;
  const baseEnd = isDayView && isWeekend ? 1080 : 1200;
  // Conservar horários excecionais e reservas fora da escala habitual visíveis.
  const earliest = Math.min(baseStart, ...data.flatMap(d => [...d.windows.map(w => minutes(w.start)), ...d.bookings.map(b => minutes(time(b.startsAt)))]));
  const latest = Math.max(baseEnd, ...data.flatMap(d => [...d.windows.map(w => minutes(w.end)), ...d.bookings.map(b => minutes(time(b.endsAt)))]));
  const start = Math.floor(earliest / 30) * 30;
  const end = Math.ceil(latest / 30) * 30;
  const rows = Array.from({ length: (end - start) / 30 }, (_, i) => start + i * 30);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());
  return <div className="agenda-time-wrapper"><div ref={scrollRef} id={isDayView?'agenda-day-grid-scroll':'agenda-week-grid-scroll'} className="agenda-time-scroll" tabIndex={0} aria-label={days.length === 1 ? 'Grelha diária' : 'Grelha semanal'}>
    <div className={`agenda-time-grid ${days.length === 7 ? 'agenda-time-grid-week' : ''}`} style={{ gridTemplateColumns: `var(--agenda-axis-width, 66px) repeat(${days.length}, minmax(0, 1fr))` }}>
      <div className="agenda-time-heading agenda-time-corner">Hora</div>
      {data.map(({ day, windows: opening }) => <button key={calendarDate(day)} type="button" className={`agenda-time-heading ${calendarDate(day) === today ? 'agenda-today' : ''}`} onClick={() => onDay(day)}>
        <span className="block font-semibold uppercase">{['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'][day.getDay()]} {day.getDate()}</span>
        <span className="block text-[10px]">{opening.map(w => `${w.start.slice(0, 5)}–${w.end.slice(0, 5)}`).join(', ') || 'Encerrado'}</span>
      </button>)}
      <div className="agenda-time-axis" style={{ height: (end - start) * minuteHeight }}>
        {rows.map(m => <div key={m} style={{ height: 38 }}>{label(m)}</div>)}
      </div>
      {data.map(({ day, bookings, windows: opening }) => {
        const layout = rangeLayout(bookings);
        return <div key={calendarDate(day)} className="agenda-day-column" style={{ height: (end - start) * minuteHeight }}>
          {rows.map(m => <div key={m} className="agenda-time-row" style={{ top: (m - start) * minuteHeight, height: 38 }}/>)}
          {opening.map(w => <div key={`${w.start}-${w.end}`} className="agenda-open-window" style={{ top: (minutes(w.start) - start) * minuteHeight, height: (minutes(w.end) - minutes(w.start)) * minuteHeight }}/>)}
          {rows.filter(m => opening.some(w => m >= minutes(w.start) && m + 30 <= minutes(w.end))).map(m => <button key={m} type="button" className="agenda-create-slot" style={{ top: (m - start) * minuteHeight, height: 38 }} aria-label={`Nova marcação ${calendarDate(day)} às ${label(m)}`} onClick={() => onCreate(day, label(m))}><span>+ Nova marcação</span></button>)}
          {bookings.map(b => {
            const pos = layout.get(b.id)!;
            const color = getBookingColor(b.id);
            const from = minutes(time(b.startsAt));
            const duration = (new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60000;
            return <button key={b.id} type="button" className="agenda-booking" data-booking-id={b.id} title={`${time(b.startsAt)}–${time(b.endsAt)} · ${b.customerName} · ${b.treatmentName} · Confirmada`} aria-label={`${time(b.startsAt)}, ${b.customerName}, ${b.treatmentName}, confirmada`} onClick={() => onBooking(b)} style={{
              top: (from - start) * minuteHeight + 1, height: duration * minuteHeight - 2,
              left: `calc(${pos.column * 100 / pos.count}% + 2px)`, width: `calc(${100 / pos.count}% - 4px)`,
              backgroundColor: color.background, borderColor: color.border, color: color.color,
            }}><strong className="block truncate">{time(b.startsAt)} · {b.customerName}</strong>{duration * minuteHeight >= 38 && <span className="block truncate">{b.treatmentName}</span>}</button>;
          })}
        </div>;
      })}
    </div>
  </div>
  {!isDayView&&<div className="agenda-week-scrollbar"><input ref={rangeRef} type="range" min={0} max={1} step={1} defaultValue={0}
    aria-label="Deslocar a semana horizontalmente" aria-controls="agenda-week-grid-scroll"
    onChange={event=>{const position=Number(event.target.value);scrollRef.current?.scrollTo({left:position,behavior:'instant'});}}/></div>}
  </div>;
}
