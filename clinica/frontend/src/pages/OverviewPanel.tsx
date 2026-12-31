import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowDown,ArrowUp,ArrowUpRight,Bell,CalendarDays,CalendarRange,CalendarPlus,ChevronRight,Clock3,Inbox,Minus,Plus} from 'lucide-react';
import {getBookingOverview,type BookingOverview,type StaffBooking} from '@/lib/api';
import {timeOf,todayISO,minutes} from '@/lib/format';
import {useAuth} from '@/lib/auth';
import BookingFormDialog from '@/components/backoffice/BookingFormDialog';
import BookingNotifications from '@/components/backoffice/BookingNotifications';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/backoffice/ui/dialog';

const zone='Europe/Lisbon';
const datePart=(value:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('pt-PT',{timeZone:zone,...options}).format(new Date(value));
const shortDate=(value:string)=>datePart(value,{day:'numeric',month:'short',year:'numeric'}).replace(/ de /g,' ');
const bookingDay=(value:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone}).format(new Date(value));
const duration=(booking:StaffBooking)=>minutes(Math.round((Date.parse(booking.endsAt)-Date.parse(booking.startsAt))/60000));

export default function OverviewPanel(){
 const {session,endExpiredSession}=useAuth();
 const [data,setData]=useState<BookingOverview|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 const [form,setForm]=useState<{mode:'new'|'edit';booking?:StaffBooking}|null>(null);
 const [notificationsOpen,setNotificationsOpen]=useState(false);
 useEffect(()=>{
  if(!session)return;
  let active=true,inFlight=false;
  const load=async()=>{
   if(inFlight)return;inFlight=true;
   try{const result=await getBookingOverview(session.token);if(active){setData(result);setError('');}}
   catch(cause){if(active){setError((cause as Error).message);if((cause as {status?:number}).status===401)endExpiredSession();}}
   finally{inFlight=false;}
  };
  void load();window.addEventListener('focus',load);window.addEventListener('clinica:bookings-changed',load);
  return()=>{active=false;window.removeEventListener('focus',load);window.removeEventListener('clinica:bookings-changed',load);};
 },[session,endExpiredSession,revision]);
 const stats=data?.stats;
 const cards=[
  {label:'Marcações de hoje',count:stats?.today,previous:stats?.previousDay,reference:'face a ontem',icon:CalendarDays},
  {label:'Marcações desta semana',count:stats?.thisWeek,previous:stats?.previousWeek,reference:'face à semana anterior',icon:CalendarRange},
  {label:'Novas marcações hoje',count:stats?.createdToday,previous:stats?.createdPreviousDay,reference:'face às criadas ontem',icon:CalendarPlus},
 ];
 const openBooking=(booking:StaffBooking)=>setForm({mode:'edit',booking});
 const listState=(empty:string)=>!data?<p className="overview-list-state" role={error?'alert':'status'}>{error?'Não foi possível carregar as marcações.':'A carregar marcações…'}</p>:<div className="overview-list-state"><Inbox size={24} strokeWidth={1.5} aria-hidden="true"/><p>{empty}</p></div>;
 return <div className="clinic-overview">
  <header className="overview-page-header"><h1 className="clinic-page-heading !mb-0">Visão geral</h1><p className="overview-current-date"><CalendarDays size={15} aria-hidden="true"/>{shortDate(new Date().toISOString())}</p></header>
  {error&&<p role="alert" className="mb-4 text-sm text-[#795A37]">Não foi possível carregar a visão geral. <button type="button" className="underline underline-offset-4" onClick={()=>setRevision(value=>value+1)}>Tentar novamente</button></p>}
  <div className="overview-metrics" aria-busy={!data&&!error}>
   {cards.map(({label,count,previous,reference,icon:Icon})=>{
    const delta=typeof count==='number'&&typeof previous==='number'?count-previous:null;
    const trend=delta===null||delta===0?'neutral':delta>0?'up':'down';
    const TrendIcon=trend==='up'?ArrowUp:trend==='down'?ArrowDown:Minus;
    const accessible=delta===null?'Comparação indisponível':delta===0?`Sem alteração ${reference}`:`${Math.abs(delta)} ${Math.abs(delta)===1?'reserva':'reservas'} ${delta>0?'a mais':'a menos'} ${reference}`;
    return <article className="overview-metric" key={label} aria-label={label}>
     <div className="overview-metric-header"><h2>{label}</h2><span className="overview-metric-icon"><Icon size={20} strokeWidth={1.5} aria-hidden="true"/></span></div>
     <p className="overview-metric-value">{count??'—'}</p>
     <div className="overview-metric-comparison"><span className={`overview-metric-trend overview-metric-trend-${trend}`} aria-label={accessible} title={accessible}><TrendIcon size={14} strokeWidth={2} aria-hidden="true"/><span aria-hidden="true">{delta===null?'—':`${delta>0?'+':''}${delta}`}</span></span></div>
    </article>;
   })}
  </div>
  <div className="overview-quick-actions"><button type="button" className="clinic-btn clinic-btn-primary" onClick={()=>setForm({mode:'new'})}><Plus size={16}/>Nova marcação</button><Link className="clinic-btn" to="/painel/agenda"><CalendarDays size={16}/>Abrir agenda</Link><button type="button" className="clinic-btn" onClick={()=>setNotificationsOpen(true)}><Bell size={16}/>Receber notificações</button></div>
  <div className="overview-detail-grid">
   <section className="overview-detail-panel" aria-labelledby="overview-upcoming-title">
    <header className="overview-panel-header"><div><h2 id="overview-upcoming-title">Próximas marcações</h2><p>Os próximos atendimentos agendados</p></div><Link className="overview-text-link" to="/painel/reservas">Ver todas<ArrowUpRight size={13} aria-hidden="true"/></Link></header>
    {data?.upcoming.length?<ul className="overview-upcoming-list">{data.upcoming.map(booking=><li key={booking.id}><button type="button" className="overview-upcoming-booking" aria-label={`Consultar marcação de ${booking.customerName}, ${shortDate(booking.startsAt)}, ${timeOf(booking.startsAt)}`} onClick={()=>openBooking(booking)}>
     <span className="overview-booking-date"><span>{datePart(booking.startsAt,{day:'2-digit',month:'short'}).replace(/ de /g,' ')}</span><strong>{timeOf(booking.startsAt)}</strong></span>
     <span className="overview-booking-details"><strong>{booking.customerName}</strong><span>{booking.treatmentName}</span><small><Clock3 size={11} aria-hidden="true"/>{duration(booking)}</small></span><ChevronRight size={16} aria-hidden="true"/>
    </button></li>)}</ul>:listState('Sem próximas marcações.')}
   </section>
   <section className="overview-detail-panel overview-activity-panel" aria-labelledby="overview-activity-title">
    <header className="overview-panel-header"><h2 id="overview-activity-title"><Bell size={16} aria-hidden="true"/>Atividade recente</h2></header>
    {data?.recent.length?<ul className="overview-activity-list">{data.recent.map(booking=><li key={booking.id}><button type="button" className="overview-activity-booking" aria-label={`Consultar última marcação de ${booking.customerName}`} onClick={()=>openBooking(booking)}><span className="overview-activity-dot"><CalendarPlus size={14} aria-hidden="true"/></span><span className="overview-booking-details"><strong>{booking.customerName}</strong><span>{booking.treatmentName}</span>{booking.createdAt&&<small>Recebida em {shortDate(booking.createdAt)} · {timeOf(booking.createdAt)}</small>}</span></button></li>)}</ul>:listState('Sem marcações recentes.')}
    <Link className="overview-activity-footer overview-text-link" to="/painel/reservas">Consultar marcações<ArrowUpRight size={13} aria-hidden="true"/></Link>
   </section>
  </div>
  <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto border-[#E6D9CA] bg-white">
      <DialogHeader><DialogTitle>Receber notificações</DialogTitle><DialogDescription>Ative os avisos de novas marcações neste dispositivo.</DialogDescription></DialogHeader>
      <BookingNotifications/>
    </DialogContent>
  </Dialog>
  {form&&<BookingFormDialog key={form.booking?.id??'new'} mode={form.mode} booking={form.booking} initialDate={form.booking?bookingDay(form.booking.startsAt):todayISO()} onClose={()=>setForm(null)} onSaved={()=>setForm(null)}/>}
 </div>;
}
