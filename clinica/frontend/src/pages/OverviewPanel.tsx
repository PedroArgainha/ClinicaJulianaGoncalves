import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CalendarRange, CalendarPlus } from 'lucide-react';
import { getBookingStats, type BookingStats } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function OverviewPanel() {
  const {session, signOut} = useAuth();
  const [data, setData] = useState<BookingStats|null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!session) return;
    let active = true;
    getBookingStats(session.token).then((v: BookingStats) => {if(active)setData(v);})
      .catch((e:Error & {status?:number}) => {if(active)setError(e.message);if(e.status===401)signOut();});
    return () => {active=false;};
  }, [session, signOut]);
  const cards = [
    {label:'Marcações de hoje', count:data?.today, icon:CalendarDays},
    {label:'Marcações desta semana',count:data?.thisWeek, icon:CalendarRange},
    {label:'Novas marcações hoje',count:data?.createdToday, icon:CalendarPlus},
  ];
  return <div className="clinic-overview">
    <h1 className="clinic-page-heading">Visão geral</h1>
    <p className="mb-6 text-sm text-[#806b51]">Resumo das reservas confirmadas da clínica.</p>
    {error && <p role="alert" className="mb-4 text-sm text-red-700">Não foi possível obter os indicadores: {error}</p>}
    <div className="grid gap-4 sm:grid-cols-3">{cards.map(({label,count,icon:Icon}) => <div className="clinic-kpi" key={label}>
      <div className="flex items-center justify-between"><span className="clinic-kpi-label">{label}</span><Icon size={20} strokeWidth={1.5} color="#907044"/></div>
      <p className="clinic-kpi-value">{count ?? '—'}</p>
    </div>)}</div>
    <div className="mt-8 flex flex-wrap gap-3"><Link to="/painel/agenda" className="clinic-btn">Abrir agenda</Link><Link to="/painel/reservas" className="clinic-btn">Ver marcações</Link></div>
    <p className="mt-5 text-xs text-[#806b51]">“Novas marcações hoje” conta reservas confirmadas que foram criadas hoje (não necessariamente agendadas para hoje). A semana começa à segunda-feira.</p>
  </div>;
}
