import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Photo } from '@/components/Photo';
import { getCampaigns, type PublicCampaign } from '@/lib/api';
import { minutes, todayISO } from '@/lib/format';

import { campaignMoney, discountLabel } from '@/lib/promotion';

function nextMidnightDelay() {
  const [year,month,day]=todayISO().split('-').map(Number);
  const utc=Date.UTC(year,month-1,day+1);
  const offset=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',hour:'2-digit',hourCycle:'h23'}).format(new Date(utc)));
  return Math.max(1000,utc-offset*3600000-Date.now()+100);
}
export function useCampaigns() {
  const [campaigns,setCampaigns]=useState<PublicCampaign[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true,inFlight=false;
    let timer:ReturnType<typeof setTimeout>;
    const load=async()=>{
      if(inFlight||document.visibilityState==='hidden')return;
      inFlight=true;
      try{const data=await getCampaigns();if(active){setCampaigns(data);setError('');}}
      catch{if(active){setCampaigns([]);setError('Não foi possível carregar a campanha.');}}
      finally{inFlight=false;if(active){setLoading(false);clearTimeout(timer);timer=setTimeout(load,nextMidnightDelay());}}
    };
    const interval=window.setInterval(()=>{void load();},60000);
    void load();window.addEventListener('focus',load);window.addEventListener('clinica:campaigns-changed',load);document.addEventListener('visibilitychange',load);
    return()=>{active=false;clearTimeout(timer);window.clearInterval(interval);window.removeEventListener('focus',load);window.removeEventListener('clinica:campaigns-changed',load);document.removeEventListener('visibilitychange',load);};
  },[]);
  const today=todayISO();
  return {campaigns:campaigns.filter(c=>c.startsOn<=today&&c.endsOn>=today&&c.imageUrl&&Array.isArray(c.offers)&&c.offers.some(o=>o.active&&o.available&&o.discountPercentage>0)).slice(0,1),loading,error};
}
const dateLabel=(value:string)=>value?new Date(`${value}T12:00:00`).toLocaleDateString('pt-PT',{day:'numeric',month:'long',year:'numeric'}):'';

/** A mesma apresentação é usada na Home, na página pública e na pré-visualização. */
export function CampaignPresentation({campaign,preview=false}:{campaign:PublicCampaign;preview?:boolean}) {
  const offers=campaign.offers.filter(offer=>offer.active&&offer.available&&offer.discountPercentage>0).slice(0,3);
  const offersRef=useRef<HTMLDivElement>(null);
  return <section className="bg-white" aria-labelledby={`campaign-title-${campaign.id}`} data-campaign-id={campaign.id}>
    <div className="border border-[#E6D9CA] bg-white p-6 text-center sm:p-10">
      <p className="mb-3 text-xs font-medium uppercase tracking-[.2em] text-[#93714B]">Campanha especial</p>
      <h2 id={`campaign-title-${campaign.id}`} className="mx-auto max-w-3xl break-words font-serif text-3xl italic leading-tight text-[#302820] sm:text-4xl">{campaign.title||'Título da campanha'}</h2>
      {campaign.description&&<p className="mx-auto mt-4 max-w-2xl whitespace-pre-line text-sm font-light leading-7 text-muted-foreground sm:text-base">{campaign.description}</p>}
      <Photo src={campaign.imageUrl} alt={campaign.title} label={campaign.title||'Campanha'} className="mt-7 h-56 w-full sm:h-80 md:h-96"/>
      <p className="mt-5 flex items-center justify-center gap-2 text-xs leading-6 text-[#795A37] sm:text-sm"><CalendarDays size={16} className="shrink-0"/>{campaign.startsOn&&campaign.endsOn?`${dateLabel(campaign.startsOn)} a ${dateLabel(campaign.endsOn)}`:'Período por definir'}</p>
      <button type="button" disabled={!offers.length} onClick={()=>offersRef.current?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})} className="mt-5 border border-[#93714B] bg-[#93714B] px-7 py-3 text-sm font-medium text-white transition-colors hover:bg-[#795A37] disabled:opacity-50">{campaign.ctaText||'Ver ofertas'}</button>
    </div>
    {!!offers.length&&<div ref={offersRef} id={`campaign-offers-${campaign.id}`} className="campaign-offers scroll-mt-4 border-x border-b border-[#E6D9CA] bg-[#F5EFE6] px-5 py-8 sm:px-8">
      <h3 className="mb-7 text-center text-xs font-semibold uppercase tracking-[.2em] text-[#93714B]">As nossas ofertas</h3>
      <div className={`grid gap-6 ${offers.length===1?'mx-auto max-w-xl':offers.length===2?'md:grid-cols-2':'md:grid-cols-3'}`}>
      {offers.map(offer=><article key={offer.id} className="campaign-offer flex min-w-0 flex-col overflow-hidden border border-[#E6D9CA] bg-white" data-offer-id={offer.id}>
        <div className="relative"><Photo src={offer.imageUrl} alt={offer.name} label={offer.name} className="h-52 w-full sm:h-56"/><span className="absolute right-3 top-3 bg-[#93714B] px-3 py-2 text-sm font-semibold text-white">−{discountLabel(offer.discountPercentage)}%</span></div>
        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <h4 className="break-words font-serif text-2xl italic text-[#302820]">{offer.name}</h4>
          {offer.description&&<p className="mt-3 line-clamp-3 text-sm font-light leading-7 text-muted-foreground">{offer.description}</p>}
          <p className="mt-4 inline-flex items-center gap-2 text-sm text-[#795A37]"><Clock3 size={16}/>{minutes(offer.durationMinutes)}</p>
          <div className="mb-5 mt-4 flex flex-wrap items-baseline gap-3"><del className="text-sm text-muted-foreground">{campaignMoney(offer.priceCents)}</del><strong className="text-xl font-semibold text-[#93714B]">{campaignMoney(offer.promotionalPriceCents)}</strong></div>
          {preview?<Button className="mt-auto" disabled>Reservar</Button>:<Button asChild className="mt-auto"><Link to={`/reservar?servico=${offer.treatmentId}&oferta=${offer.id}`} aria-label={`Reservar ${offer.name}`}>Reservar</Link></Button>}
        </div>
      </article>)}
      </div>
    </div>}

  </section>;
}
export function CampaignsPreview() {
  const {campaigns}=useCampaigns();
  if(!campaigns.length)return null;
  return <div className="bg-white px-6 py-12 md:py-16"><div className="mx-auto max-w-6xl"><CampaignPresentation campaign={campaigns[0]}/></div></div>;
}
