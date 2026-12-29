import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {ChevronLeft,ChevronRight,ChevronDown,Mail,User,Phone,MessageSquare,Calendar,Clock,Loader2,CheckCircle2,Search} from 'lucide-react';
import {ApiError,createBooking,getBookingQuote,getSlotAvailability,getDays,type Day,type BookingConfirmation,type BookingQuote,type SlotAvailability} from '@/lib/api';
import {useCatalog} from '@/lib/catalog';
import {parseDay,priceLabel,todayISO,timeOf,dayLong} from '@/lib/format';
import {campaignMoney,discountLabel} from '@/lib/promotion';
import {Notice} from '@/components/ui/field';
import '@/styles/booking-slots.css';
import {canBookService} from '@/lib/treatment-navigation';
import {site} from '@/lib/site';

const dateISO=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

/** Hoje, se houver vagas; senão, o primeiro dia com vagas nos próximos três meses. Numa oferta, só conta até ao fim da promoção. */
async function firstDayWithVacancies(serviceId:number,campaignOfferId:number|null):Promise<string|null>{
 const today=todayISO();
 const lastDay=campaignOfferId?(await getBookingQuote(serviceId,campaignOfferId,today)).promotionEndsOn:null;
 for(const [offset,count] of [[0,31],[31,60]]){
  const start=parseDay(today);start.setDate(start.getDate()+offset);
  if(lastDay&&dateISO(start)>lastDay)return null;
  const found=(await getDays(serviceId,dateISO(start),count)).find(day=>day.free>0&&(!lastDay||day.date<=lastDay));
  if(found)return found.date;
 }
 return null;
}

/** Fluxo visual AppointmentPopup da Sofia, ligado ao calendário global da clínica. */
export default function Book() {
 const {services,loading,error:catalogError}=useCatalog();
 const [params,setParams]=useSearchParams();
 const serviceId=Number(params.get('servico'))||null;
 const campaignOfferId=Number(params.get('oferta'))||null;
 // Sem dia no endereço, a página escolhe o primeiro com vagas; um dia escolhido pela pessoa mantém-se.
 const chosenDate=params.get('data');
 const autoKey=`${serviceId}:${campaignOfferId}`;
 const [autoDay,setAutoDay]=useState<{key:string;date:string|null}|null>(null);
 const findingDay=Boolean(serviceId&&!chosenDate&&autoDay?.key!==autoKey);
 const date=chosenDate||(autoDay?.key===autoKey?autoDay.date:null)||todayISO();
 const [step,setStep]=useState(0);
 const [currentMonth,setCurrentMonth]=useState(()=>date.slice(0,7)+'-01');
 const selectedDate=useMemo(()=>parseDay(date),[date]);
 const [selectedTime,setSelectedTime]=useState<string|null>(null);
 const [timeSlots,setTimeSlots]=useState<SlotAvailability[]>([]);
 const [availabilityKey,setAvailabilityKey]=useState('');
 const [isLoadingBusyIntervals,setIsLoadingBusyIntervals]=useState(false);
 const [availabilityError,setAvailabilityError]=useState('');
 const [quoteResult,setQuoteResult]=useState<{key:string;value:BookingQuote}|null>(null);
 const [quoteError,setQuoteError]=useState('');
 const [quoteLoading,setQuoteLoading]=useState(false);
 const [revision,setRevision]=useState(0);
 const [isSubmitting,setIsSubmitting]=useState(false);
 const [submitError,setSubmitError]=useState('');
 const [done,setDone]=useState<BookingConfirmation|null>(null);
 const [formData,setFormData]=useState({name:'',email:'',phone:'',notes:'',reminderRequested:false});
 const [isServiceDropdownOpen,setIsServiceDropdownOpen]=useState(false);
 const [serviceSearch,setServiceSearch]=useState('');
 const [monthAvailability,setMonthAvailability]=useState<{key:string;days:Day[]}|null>(null);
 const [monthError,setMonthError]=useState('');
 const serviceTriggerRef=useRef<HTMLButtonElement>(null);
 const daysRef=useRef<HTMLDivElement>(null);
 const pendingDayScroll=useRef<'start'|'end'|null>(null);
 const stripMonthCooldown=useRef(0);
 const stripTouch=useRef<{x:number;y:number;start:boolean;end:boolean}|null>(null);
 const dropdownRef=useRef<HTMLDivElement>(null);
 const detailsRef=useRef<HTMLFormElement>(null);
 const quoteKey=`${serviceId}:${campaignOfferId}:${date}:${revision}`;
 const quote=quoteResult?.key===quoteKey?quoteResult.value:null;
 const slotsPending=isLoadingBusyIntervals||Boolean(serviceId&&availabilityKey!==`${serviceId}:${date}:${revision}`);
 const selectedSlot=availabilityKey===`${serviceId}:${date}:${revision}`?timeSlots.find(s=>s.label===selectedTime):undefined;
 const catalogServices=services.filter(canBookService).map(s=>({id:s.id,name:s.name,duration:s.durationMinutes,price:s.id===serviceId&&quote?quote.priceCents/100:s.priceCents/100}));
 const selectedService=catalogServices.find(s=>s.id===serviceId)??null;
 const formatPrice=(value:number)=>campaignOfferId?campaignMoney(Math.round(value*100)):priceLabel(Math.round(value*100));
 const days=useMemo(()=>{const first=parseDay(currentMonth);return Array.from({length:new Date(first.getFullYear(),first.getMonth()+1,0).getDate()+7},(_,i)=>new Date(first.getFullYear(),first.getMonth(),i+1,12));},[currentMonth]);
 const dayLabels=useMemo(()=>{
  const short=new Intl.DateTimeFormat('pt-PT',{weekday:'short'});
  const full=new Intl.DateTimeFormat('pt-PT',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  return new Map(days.map(day=>[dateISO(day),{weekday:short.format(day).replace('.',''),label:full.format(day),number:Number(dateISO(day).replaceAll('-',''))}]));
 },[days]);
 const todayNumber=Number(todayISO().replaceAll('-',''));
 const monthName=parseDay(currentMonth).toLocaleDateString('pt-PT',{month:'long'}).toLocaleLowerCase('pt-PT');
 const monthYear=parseDay(currentMonth).getFullYear();
 const monthKey=`${serviceId}:${currentMonth}:${revision}`;
 const monthReady=monthAvailability?.key===monthKey;
 const freeByDay=new Map(monthReady?monthAvailability.days.map(d=>[d.date,d.free]):[]);
 const normalise=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-PT');
 const filteredServices=catalogServices.filter(s=>normalise(s.name).includes(normalise(serviceSearch.trim())));
 const getLisbonDateNumber=(d:Date)=>Number(dateISO(d).replaceAll('-',''));
 const withinPromotion=(d:Date)=>!campaignOfferId||!quote||((!quote.promotionStartsOn||dateISO(d)>=quote.promotionStartsOn)&&(!quote.promotionEndsOn||dateISO(d)<=quote.promotionEndsOn));
 useEffect(()=>{if(!serviceId&&!params.has('servico')&&services.some(canBookService))setParams({servico:String(services.find(canBookService)!.id),...(chosenDate?{data:chosenDate}:{})},{replace:true});},[services,serviceId,params,setParams,chosenDate]);
 useEffect(()=>{
  if(!findingDay||!serviceId)return;
  let active=true;
  // Se a procura falhar, abre no dia de hoje; os pedidos seguintes mostram o erro.
  firstDayWithVacancies(serviceId,campaignOfferId).catch(()=>null).then(found=>{
   if(!active)return;
   setAutoDay({key:autoKey,date:found});setCurrentMonth((found??todayISO()).slice(0,7)+'-01');
  });
  return()=>{active=false;};
 },[findingDay,serviceId,campaignOfferId,autoKey]);
 useEffect(()=>{if(isServiceDropdownOpen)setServiceSearch('');},[isServiceDropdownOpen]);
 useEffect(()=>{
  let active=true;setMonthError('');setMonthAvailability(null);
  if(!serviceId||findingDay)return;
  const first=parseDay(currentMonth),count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate()+7;
  getDays(serviceId,currentMonth,count).then(days=>{if(active)setMonthAvailability({key:monthKey,days});})
   .catch(cause=>{if(active)setMonthError((cause as Error).message);});
  return()=>{active=false;};
 },[serviceId,currentMonth,monthKey,findingDay]);
 useEffect(()=>{
  let active=true;
  let timer:ReturnType<typeof setTimeout>;
  setSelectedTime(null);setTimeSlots([]);setAvailabilityKey('');setAvailabilityError('');
  if(!serviceId){setIsLoadingBusyIntervals(false);return;}
  setIsLoadingBusyIntervals(true);
  if(findingDay)return;
  // O pedido começa logo; os dados só aparecem depois da pausa mínima comum.
  const pause=new Promise<void>(resolve=>{timer=setTimeout(resolve,450);});
  const result=getSlotAvailability(serviceId,date).then(items=>({items,error:''})).catch(cause=>({items:[] as SlotAvailability[],error:(cause as Error).message}));
  void Promise.all([result,pause]).then(([response])=>{
    if(!active)return;
    setTimeSlots(response.items);setAvailabilityError(response.error);
    setAvailabilityKey(`${serviceId}:${date}:${revision}`);setIsLoadingBusyIntervals(false);
  });
  return()=>{active=false;clearTimeout(timer);};
 },[serviceId,date,revision,findingDay]);
 useEffect(()=>{
  let active=true;setQuoteResult(null);setQuoteError('');
  if(!serviceId||findingDay)return;setQuoteLoading(true);
  getBookingQuote(serviceId,campaignOfferId,date).then(value=>{if(active)setQuoteResult({key:quoteKey,value});})
   .catch(cause=>{if(active)setQuoteError((cause as Error).message);}).finally(()=>{if(active)setQuoteLoading(false);});
  return()=>{active=false;};
 },[serviceId,campaignOfferId,date,quoteKey,findingDay]);
 useEffect(()=>{
  const close=(e:MouseEvent)=>{if(!dropdownRef.current?.contains(e.target as Node))setIsServiceDropdownOpen(false);};
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setIsServiceDropdownOpen(false);serviceTriggerRef.current?.focus({preventScroll:true});}};
  document.addEventListener('mousedown',close);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('keydown',escape);};
 },[]);
 useEffect(()=>{
  const strip=daysRef.current;if(!strip)return;
  if(pendingDayScroll.current){strip.scrollTo({left:pendingDayScroll.current==='end'?strip.scrollWidth-strip.clientWidth:0,behavior:'instant'});pendingDayScroll.current=null;return;}
  const anchor=strip.querySelector<HTMLElement>('[aria-pressed="true"]')??strip.querySelector<HTMLElement>('[data-is-today="true"]');
  if(anchor)strip.scrollLeft=Math.max(0,anchor.offsetLeft-strip.offsetLeft-strip.clientWidth/2+anchor.clientWidth/2);
 },[currentMonth,loading,step,autoDay]);
 useEffect(()=>{
  const panel=document.querySelector<HTMLElement>(`[data-booking-step="${step}"]`);
  panel?.focus({preventScroll:true});
  if((step===1||step===2)&&panel){
   const headerHeight=document.querySelector('header')?.getBoundingClientRect().height??0;
   window.scrollTo({top:Math.max(0,window.scrollY+panel.getBoundingClientRect().top-headerHeight-16),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
 },[step]);
 function pickService(id:number){setStep(0);setSubmitError('');setParams({servico:String(id),...(chosenDate?{data:chosenDate}:{})},{replace:true});}
 function pickDate(day:Date){setSubmitError('');if(dateISO(day).slice(0,7)!==currentMonth.slice(0,7)){pendingDayScroll.current=null;setCurrentMonth(dateISO(day).slice(0,7)+'-01');}setParams({servico:String(serviceId),data:dateISO(day),...(campaignOfferId?{oferta:String(campaignOfferId)}:{})},{replace:true});}
 function moveMonth(amount:number){
  const d=parseDay(currentMonth);d.setMonth(d.getMonth()+amount);
  if(dateISO(d).slice(0,7)<todayISO().slice(0,7))return;
  pendingDayScroll.current=amount>0?'start':'end';setCurrentMonth(dateISO(d));
 }
 function crossStripMonth(direction:number){
  if(Date.now()<stripMonthCooldown.current)return;
  stripMonthCooldown.current=Date.now()+700;moveMonth(direction);
 }
 function scrollDays(direction:number){
  const strip=daysRef.current;if(!strip)return;
  const atEdge=direction>0?strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2:strip.scrollLeft<=2;
  if(atEdge)crossStripMonth(direction);
  else strip.scrollBy({left:direction*200,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 const prevMonth=()=>moveMonth(-1),nextMonth=()=>moveMonth(1);
 async function handleConfirm(){
  if(isSubmitting||!selectedService||!selectedSlot?.available||!quote||quoteError)return;
  if(!detailsRef.current?.reportValidity())return;
  setIsSubmitting(true);setSubmitError('');
  try{const result=await createBooking({treatmentId:selectedService.id,startsAt:selectedSlot.startsAt,customerName:formData.name.trim(),customerEmail:formData.email.trim(),customerPhone:formData.phone.trim(),notes:formData.notes.trim(),reminderRequested:formData.reminderRequested,expectedPriceCents:quote.priceCents,...(campaignOfferId?{campaignOfferId}:{})});setDone(result);setStep(2);}
  catch(cause){setSubmitError((cause as Error).message);if(cause instanceof ApiError&&cause.status===409){setSelectedTime(null);setStep(0);setRevision(v=>v+1);}}
  finally{setIsSubmitting(false);}
 }
 function restart(){setDone(null);setStep(0);setSelectedTime(null);setFormData({name:'',email:'',phone:'',notes:'',reminderRequested:false});setSubmitError('');setRevision(v=>v+1);}
 const requestedService=services.find(service=>service.id===serviceId);
 if(requestedService?.requiresContact)return <section className="mx-auto max-w-xl px-6 py-16"><h1 className="text-2xl font-semibold">{requestedService.name}</h1><p className="mt-4 text-neutral-500">Este tratamento requer contacto prévio com a clínica.</p><a className="mt-6 inline-flex bg-[#93714B] px-6 py-3 text-white" href={site.phoneHref}>Pedir informações</a></section>;
 return <div className="flex min-h-screen flex-col bg-zinc-50 pb-24 font-sans">
  <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 md:px-8 lg:px-12 xl:px-20">
   <div className="mb-16 mt-8 text-center"><p className="mb-2 text-lg font-light text-black">SERVIÇO</p><h1 className="text-3xl font-semibold uppercase text-[#93714B] md:text-4xl">Marcação online</h1><p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-neutral-600 md:text-base">Escolha o tratamento, o dia e a hora que prefere e deixe os seus contactos. O Centro Clínico Juliana Gonçalves fica em Ponte, Guimarães.</p></div>
   {catalogError&&<Notice>{catalogError}</Notice>}
   {loading&&<p role="status" className="flex items-center justify-center gap-3 py-12 text-neutral-500"><Loader2 className="animate-spin" size={20}/>A carregar serviços…</p>}
   {!loading&&!catalogError&&!services.length&&<p className="py-12 text-center text-neutral-500">Não existem serviços disponíveis neste momento.</p>}
   {!loading&&services.length>0&&<>
   {!selectedService&&<Notice>Serviço indisponível. Escolha outro serviço.</Notice>}
   {step!==2&&<>
    {(availabilityError||monthError||quoteError||(step===0&&submitError))&&<Notice>{quoteError||availabilityError||monthError||submitError}{quoteError&&campaignOfferId&&<button type="button" className="mt-2 block underline" onClick={()=>pickService(serviceId!)}>Reservar ao preço habitual</button>}<button type="button" className="mt-2 block underline" onClick={()=>setRevision(v=>v+1)}>Tentar novamente</button></Notice>}
    {campaignOfferId&&quote&&<p className="mx-auto mb-6 max-w-2xl border border-[#E6D9CA] bg-[#F5EFE6] p-4 text-sm text-[#795A37]">{quote.campaignTitle} · −{discountLabel(quote.discountPercentage)}% · Tratamento entre {quote.promotionStartsOn?.split('-').reverse().join('/')} e {quote.promotionEndsOn?.split('-').reverse().join('/')}. Preço habitual: <del>{campaignMoney(quote.originalPriceCents)}</del> · Valor promocional: <strong>{campaignMoney(quote.priceCents)}</strong>.</p>}
   </>}
   {step===2&&done?<div data-booking-step="2" tabIndex={-1} className="mx-auto flex w-full max-w-xl flex-col overflow-hidden bg-white shadow-2xl">
    <div className="border-b border-neutral-100 bg-neutral-50/60 px-8 pb-8 pt-12 text-center"><CheckCircle2 size={48} className="mx-auto mb-3 text-[#93714B]"/><h2 className="text-3xl font-semibold text-[#93714B]">Marcação Completa</h2><p className="mt-2 text-sm text-neutral-500">A sua marcação foi confirmada com sucesso.</p></div>
    <div className="space-y-5 p-6 sm:p-8"><div className="space-y-4 border border-neutral-200 bg-white p-4"><div className="flex justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-neutral-400">Serviço</p><p className="font-semibold text-neutral-800">{done.treatmentName}</p></div><div className="text-right"><p className="text-sm text-neutral-500">{selectedService?.duration} min</p>{done.priceCents!=null&&<p className="text-sm font-semibold text-[#93714B]">{done.campaignTitle?campaignMoney(done.priceCents):priceLabel(done.priceCents)}</p>}</div></div>{done.campaignTitle&&<p className="text-sm text-[#795A37]">{done.campaignTitle} · −{discountLabel(done.discountPercentage??0)}%</p>}<div className="grid gap-4 border-t border-neutral-100 pt-2 sm:grid-cols-2"><div><p className="text-xs uppercase tracking-widest text-neutral-400">Data</p><p className="font-medium text-neutral-800">{dayLong(date)}</p></div><div><p className="text-xs uppercase tracking-widest text-neutral-400">Hora</p><p className="font-medium text-neutral-800">{timeOf(done.startsAt)}</p></div></div></div>
    <div className="space-y-3 border border-neutral-200 bg-white p-4"><p className="text-xs uppercase tracking-widest text-neutral-400">Dados do cliente</p><p className="text-sm"><strong>Nome:</strong> {formData.name}</p>{done.customerEmail&&<p className="text-sm"><strong>Email:</strong> {done.customerEmail}</p>}{done.customerPhone&&<p className="text-sm"><strong>Telemóvel:</strong> {done.customerPhone}</p>}{done.notes&&<p className="whitespace-pre-line text-sm"><strong>Notas:</strong> {done.notes}</p>}</div></div>
    <div className="flex gap-3 border-t border-neutral-100 bg-white p-6"><button type="button" onClick={restart} className="flex-1 bg-neutral-100 py-4 text-sm font-bold uppercase tracking-widest text-neutral-700 hover:bg-neutral-200">Nova Marcação</button><Link to="/" className="flex-1 bg-[#93714B] py-4 text-center text-sm font-bold uppercase tracking-widest text-white hover:bg-[#795A37]">Voltar ao início</Link></div>
   </div>:(
      <div
        className="relative w-full max-w-2xl mx-auto overflow-hidden bg-white shadow-md"
      >
        {step===0?(
        <div className="flex w-full flex-col bg-white" data-booking-step="0" tabIndex={-1}>
          <div className="flex-1">
            <div className="py-6 px-6 bg-white">
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-6 text-left">
                Selecione o Serviço
              </p>
              <div className="relative" ref={dropdownRef}>
                <button
                  ref={serviceTriggerRef} aria-expanded={isServiceDropdownOpen} aria-label="Escolha um serviço" type="button" onClick={() =>
                    setIsServiceDropdownOpen(!isServiceDropdownOpen)
                  }
                  className="relative w-full bg-white border border-neutral-200 text-neutral-800 px-4 py-4 pr-12 text-left focus:outline-none focus:ring-1 focus:ring-[#93714B] focus:border-[#93714B] transition-all cursor-pointer font-medium text-sm"
                >
                  <span className="block truncate">
                    {selectedService
                      ? `${selectedService.name} — (${formatPrice(selectedService.price)} • ${selectedService.duration} min)`
                      : "Escolha um serviço"}
                  </span>
                  <ChevronDown
                    size={20}
                    className={`pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#93714B] transition-transform duration-300 ${isServiceDropdownOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {isServiceDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 z-210 mt-1 bg-white border border-neutral-100 shadow-xl max-h-60 overflow-y-auto custom-scrollbar">
                    <div className="sticky top-0 z-10 border-b border-neutral-100 bg-white p-2">
                      <div className="relative"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#93714B]"/><input autoFocus type="search" aria-label="Pesquisar serviços" placeholder="Pesquisar serviços..." value={serviceSearch} onChange={e=>setServiceSearch(e.target.value)} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();dropdownRef.current?.querySelector<HTMLButtonElement>('[data-service-option]')?.focus();}}} className="w-full border border-neutral-200 bg-white py-3 pl-10 pr-3 text-base text-neutral-800 outline-none sm:text-sm focus:border-[#93714B]"/></div>
                    </div>
                    {filteredServices.length===0&&<p role="status" className="px-4 py-4 text-sm text-neutral-500">Nenhum serviço encontrado.</p>}
                    {filteredServices.map((service) => (
                      <button
                        key={service.id} data-service-option
                        onClick={() => {
                          if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
                          pickService(service.id);
                          setIsServiceDropdownOpen(false);
                          serviceTriggerRef.current?.focus({preventScroll:true});
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-neutral-50 transition-colors border-b border-neutral-50 last:border-none flex flex-col gap-0.5 ${
                          selectedService?.id === service.id
                            ? "bg-neutral-50 border-l-4 border-l-[#93714B]"
                            : ""
                        }`}
                      >
                        <span className="font-semibold text-sm text-neutral-800 wrap-break-word">
                          {service.name}
                        </span>
                        <span className="text-xs text-neutral-500">
                          {formatPrice(service.price)} • {service.duration} min
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="py-6 px-6 bg-neutral-50">
              <div className="mb-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest">
                  Selecione o Dia
                </p>
                <div className="flex w-full items-center justify-between gap-4 sm:w-auto">
                  <button
                    disabled={currentMonth.slice(0,7)<=todayISO().slice(0,7)} aria-label="Mês anterior" onClick={prevMonth}
                    className="p-1 hover:text-[#93714B] transition-colors cursor-pointer"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <span className="min-w-25 text-center text-sm font-semibold text-neutral-800">
                    {monthName}<span className="hidden sm:inline"> de {monthYear}</span>
                  </span>
                  <button
                    aria-label="Mês seguinte" onClick={nextMonth}
                    className="p-1 hover:text-[#93714B] transition-colors cursor-pointer"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                <button
                  onClick={()=>scrollDays(-1)}
                  aria-label="Dias anteriores" className="p-2 text-[#93714B] cursor-pointer"
                >
                  <ChevronLeft size={24} />
                </button>

                <div
                  ref={daysRef}
                  onWheel={event=>{
                    const strip=event.currentTarget;const delta=Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.shiftKey?event.deltaY:0;
                    if(delta>0&&strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2)crossStripMonth(1);
                    else if(delta<0&&strip.scrollLeft<=2)crossStripMonth(-1);
                  }}
                  onTouchStart={event=>{const point=event.touches[0],strip=event.currentTarget;stripTouch.current={x:point.clientX,y:point.clientY,start:strip.scrollLeft<=2,end:strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2};}}
                  onTouchEnd={event=>{
                    const start=stripTouch.current,point=event.changedTouches[0];stripTouch.current=null;if(!start||!point)return;
                    const delta=start.x-point.clientX;if(Math.abs(delta)<40||Math.abs(delta)<=Math.abs(start.y-point.clientY))return;
                    if(delta>0&&start.end)crossStripMonth(1);else if(delta<0&&start.start)crossStripMonth(-1);
                  }}
                  onTouchCancel={()=>{stripTouch.current=null;}}
                  className="flex gap-3 overflow-x-auto pb-4 no-scrollbar snap-x scroll-smooth cursor-grab"
                >
                  {days.map((day) => {
                    const info=dayLabels.get(dateISO(day))!;
                    const todayLisbonDateNumber = todayNumber;
                    const dayLisbonDateNumber = info.number;
                    const selectedLisbonDateNumber = selectedDate
                      ? getLisbonDateNumber(selectedDate)
                      : null;
                    const isSelected = selectedLisbonDateNumber === dayLisbonDateNumber;
                    const isToday = todayLisbonDateNumber === dayLisbonDateNumber;
                    const isPastDay = dayLisbonDateNumber < todayLisbonDateNumber;
                    const noVacancies=monthReady&&freeByDay.get(dateISO(day))===0;
                    const dayDisabled=isPastDay||!withinPromotion(day)||!monthReady||noVacancies;
                    const dayName = info.weekday;

                    return (
                      <button
                        key={dateISO(day)}
                        data-is-today={isToday}
                        disabled={dayDisabled}
                        aria-label={`${info.label}${noVacancies?', sem vagas':!monthReady?', a verificar disponibilidade':''}`}
                        aria-pressed={isSelected}
                        onClick={() => pickDate(day)}
                        className={`flex flex-col items-center gap-1 min-w-12.5 py-3 transition-all snap-center ${
                          dayDisabled
                            ? "bg-neutral-100 text-neutral-300 cursor-not-allowed"
                            : isSelected
                            ? "bg-[#93714B] text-white shadow-lg scale-105"
                            : "bg-white text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                        }`}
                      >
                        <span className="text-[10px] uppercase font-light">
                          {dayName}
                        </span>
                        <span className="text-lg font-bold">
                          {day.getDate()}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={()=>scrollDays(1)}
                  aria-label="Dias seguintes" className="p-2 text-[#93714B] cursor-pointer"
                >
                  <ChevronRight size={24} />
                </button>
              </div>
            </div>

            <div className="booking-slot-section py-8 px-6" aria-busy={slotsPending}>
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-6">
                Horários Disponíveis
              </p>

              {slotsPending ? (
                <div role="status" className="booking-slot-loading flex items-center justify-center py-6">
                  <Loader2 size={16} className="animate-spin text-[#93714B]" />
                  <span className="sr-only">A carregar horários…</span>
                </div>
              ) : timeSlots.length > 0 ? (
                <div key={availabilityKey} className="booking-slot-grid grid grid-cols-4 sm:grid-cols-6 gap-3">
                  {timeSlots.map((item,index) => {
                    const time=item.label;
                    const isBusy=!item.available;
                    const isSelected = selectedTime === time;
                    return (
                      <button
                        key={time}
                        style={{'--slot-row-mobile':Math.min(Math.floor(index/4),8),'--slot-row-desktop':Math.min(Math.floor(index/6),8)} as CSSProperties}
                        disabled={isBusy}
                        aria-label={`${time}${isBusy ? item.reason==='BUSY' ? ', ocupado' : ', indisponível' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedTime(time)}
                        className={`booking-slot py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                          isBusy
                            ? "bg-neutral-200 border border-neutral-200 text-neutral-400 cursor-not-allowed"
                            : isSelected
                            ? "bg-[#93714B] text-white"
                            : "bg-white border border-neutral-200 text-neutral-600 hover:border-[#93714B] hover:text-[#93714B]"
                        }`}
                      >
                        {time}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-6 border border-dashed border-neutral-200 bg-neutral-50 rounded-lg">
                  <p className="text-sm text-neutral-500 italic">
                    Não existem horários para este serviço nesta data.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="p-6 border-t border-neutral-100 bg-white">
            <button
              onClick={()=>{setSubmitError('');setStep(1);}}
              disabled={!selectedService || !selectedDate || !selectedSlot?.available || !quote || quoteLoading || !!quoteError || !!availabilityError}
              className="w-full bg-[#93714B] text-white py-4 font-bold text-sm tracking-widest hover:bg-[#795A37] transition-all disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed cursor-pointer uppercase"
            >
              Continuar
            </button>
          </div>
        </div>
        ):(
        <div className="flex w-full flex-col bg-white" data-booking-step="1" tabIndex={-1}>
          <div className="flex-1">
            <div className="pt-10 pb-6 px-10 border-b border-neutral-100 bg-neutral-50/50">
              <h2 className="text-2xl font-semibold text-[#93714B] mb-1">
                Dados do Agendamento
              </h2>
              <p className="text-sm text-neutral-500">
                Por favor, preencha os seus dados para finalizar.
              </p>
            </div>

            <div className="space-y-8 px-6 pt-6 pb-3 sm:px-10 sm:pt-10 sm:pb-4">
              {submitError&&<Notice>{submitError}</Notice>}
              {quoteLoading&&<p role="status" className="text-sm text-neutral-500">A confirmar o preço…</p>}
              <div className="bg-neutral-50 p-4 border border-neutral-100 rounded-sm">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="font-bold text-neutral-800">
                      {selectedService?.name}
                    </h3>

                  </div>
                  <div className="text-right">
                    <p className="text-xs text-neutral-400">
                      {selectedService?.duration} min
                    </p>
                    <p className="text-sm font-semibold text-[#93714B]">
                      {formatPrice(selectedService?.price ?? 0)}
                    </p>
                  </div>
                </div>
                <div className="pt-2 border-t border-neutral-200 flex gap-4 text-sm font-medium text-neutral-700">
                  <div className="flex items-center gap-1">
                    <Calendar size={14} className="text-[#93714B]" />
                    {selectedDate?.toLocaleDateString("pt-PT", {
                      day: "2-digit",
                      month: "long",
                    })}
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock size={14} className="text-[#93714B]" />
                    {selectedTime}
                  </div>
                </div>
              </div>

              <form ref={detailsRef} className="space-y-6" onSubmit={e=>{e.preventDefault();void handleConfirm();}}>
                <div>
                  <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-2">
                    Nome Completo
                  </label>
                  <div className="relative">
                    <User
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      size={18}
                    />
                    <input
                      type="text" aria-label="Nome completo" autoComplete="name" maxLength={120} required
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      placeholder="Seu nome"
                      className="w-full bg-white border border-neutral-200 pl-10 pr-4 py-3 focus:outline-none focus:ring-1 focus:ring-[#93714B] focus:border-[#93714B] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-2">
                    Email
                  </label>
                  <div className="relative">
                    <Mail
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      size={18}
                    />
                    <input
                      type="email" aria-label="Email" autoComplete="email" maxLength={200} required={!formData.phone.trim()}
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      placeholder="seu@email.com"
                      className="w-full bg-white border border-neutral-200 pl-10 pr-4 py-3 focus:outline-none focus:ring-1 focus:ring-[#93714B] focus:border-[#93714B] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-2">
                    Telemóvel
                  </label>
                  <div className="relative">
                    <Phone
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      size={18}
                    />
                    <input
                      type="tel" aria-label="Telemóvel" autoComplete="tel" maxLength={40} required={!formData.email.trim()}
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
                      placeholder="9XXXXXXXX"
                      className="w-full bg-white border border-neutral-200 pl-10 pr-4 py-3 focus:outline-none focus:ring-1 focus:ring-[#93714B] focus:border-[#93714B] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-2">
                    Notas (Opcional)
                  </label>
                  <div className="relative">
                    <MessageSquare
                      className="absolute left-3 top-4 text-neutral-400"
                      size={18}
                    />
                    <textarea aria-label="Notas (opcional)" maxLength={2000}
                      value={formData.notes}
                      onChange={(e) =>
                        setFormData({ ...formData, notes: e.target.value })
                      }
                      placeholder="Alguma observação importante?"
                      rows={3}
                      className="w-full bg-white border border-neutral-200 pl-10 pr-4 py-3 focus:outline-none focus:ring-1 focus:ring-[#93714B] focus:border-[#93714B] transition-all resize-none"
                    />
                  </div>
                </div>
                <label className="flex items-start gap-3 text-sm text-foreground">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-gold-deep"
                    checked={formData.reminderRequested}
                    onChange={(e) => setFormData(data => ({ ...data, reminderRequested: e.target.checked }))} />
                  Lembrem-me da minha marcação
                </label>
                <p className="text-sm leading-6 text-muted-foreground">
                  Os dados fornecidos serão utilizados para gerir a sua marcação, nos termos da nossa{' '}
                  <Link to="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className="font-medium text-gold-deep underline underline-offset-4">Política de Privacidade<span className="sr-only"> (nova aba)</span></Link>.
                </p>
              </form>
            </div>
          </div>

          <div className="flex gap-3 border-t border-neutral-100 bg-white px-6 pt-3 pb-6">
            <button
              onClick={() => setStep(0)}
              disabled={isSubmitting}
              className="flex-1 bg-neutral-100 text-neutral-600 py-4 font-bold text-sm tracking-widest hover:bg-neutral-200 transition-all disabled:opacity-50 cursor-pointer uppercase"
            >
              Voltar
            </button>
            <button
              onClick={()=>void handleConfirm()}
              disabled={!formData.name.trim() || (!formData.email.trim() && !formData.phone.trim()) || isSubmitting || !quote || quoteLoading || !!quoteError || !selectedSlot?.available}
              className="flex-2 flex justify-center items-center gap-2 bg-[#93714B] text-white py-4 font-bold text-sm tracking-widest hover:bg-[#795A37] transition-all disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed cursor-pointer uppercase"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  A confirmar...
                </>
              ) : (
                "Confirmar"
              )}
            </button>
          </div>
        </div>
        )}
      </div>
   )}
   </>}
  </div>
 </div>;
}
