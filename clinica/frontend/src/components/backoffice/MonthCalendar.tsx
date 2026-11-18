import { useMemo, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const calendarDate = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const button = 'inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 border border-[rgba(147,113,75,0.2)] bg-white px-4 py-[0.55rem] text-[0.78rem] font-medium tracking-[0.02em] text-[#93714B] transition-all hover:border-[#93714B] hover:bg-[rgba(147,113,75,0.05)]';

/** Estrutura visual extraída de Horários. Cada página conserva as ações e o conteúdo dos dias. */
export default function MonthCalendar({ month, onMonthChange, today, renderDay, children, className = '', showNavigation = true }: {
  month: Date;
  onMonthChange: (month: Date) => void;
  today: string;
  renderDay: (date: string, cellClass: string, dayNumber: ReactNode) => ReactNode;
  children?: ReactNode;
  className?: string;
  showNavigation?: boolean;
}) {
  const cells = useMemo(() => {
    const offset = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array.from({ length: offset }, () => ''), ...Array.from({ length: count }, (_, i) => calendarDate(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
  }, [month]);
  return <section className={`border border-[#E6D9CA] bg-white ${className}`} aria-label="Calendário mensal">
    {showNavigation && <div className="flex items-center justify-between gap-2 border-b border-[#E6D9CA] p-2 sm:p-3">
      <button type="button" className={button} aria-label="Mês anterior" onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={16}/></button>
      <h2 className="text-sm font-semibold normal-case text-[#302820]">{month.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }).toLowerCase()}</h2>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => { const date = new Date(`${today}T12:00:00`); onMonthChange(new Date(date.getFullYear(), date.getMonth(), 1)); }}>Hoje</button>
        <button type="button" className={button} aria-label="Mês seguinte" onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={16}/></button>
      </div>
    </div>}
    <div className="grid grid-cols-7 gap-px bg-[#E6D9CA]">
      {weekdays.map(day => <div key={day} className="bg-[#F7F3EE] py-2 text-center text-xs font-semibold lowercase text-[#795A37]">{day}</div>)}
      {cells.map((date, i) => !date
        ? <div key={`empty-${i}`} className="min-h-[64px] bg-white sm:min-h-[82px]"/>
        : <div key={date} className="contents">{renderDay(date,
          `flex min-h-[68px] min-w-0 flex-col items-start p-1.5 text-left transition-colors disabled:cursor-wait disabled:opacity-60 sm:min-h-[88px] sm:p-2 ${date === today ? 'ring-2 ring-inset ring-[#93714B]' : ''}`,
          <span className={`flex h-6 min-w-6 items-center justify-center text-xs font-semibold ${date === today ? 'bg-[#93714B] text-white' : 'text-[#302820]'}`}>{Number(date.slice(-2))}</span>
        )}</div>)}
    </div>
    {children}
  </section>;
}
