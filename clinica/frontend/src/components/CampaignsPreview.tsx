import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SectionTitle } from '@/components/SectionTitle';
import { Photo } from '@/components/Photo';
import { getCampaigns, type Campaign } from '@/lib/api';

export function useCampaigns() {
  const [campaigns,setCampaigns]=useState<Campaign[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{ let mounted=true; getCampaigns().then(data=>{if(mounted)setCampaigns(data);}).catch(()=>{if(mounted)setError('Não foi possível carregar as campanhas.');}).finally(()=>{if(mounted)setLoading(false);});return ()=>{mounted=false;};},[]);
  return {campaigns,loading,error};
}
export function CampaignCard({campaign}:{campaign:Campaign}) {
  const target=campaign.ctaTarget && /^\/(?!\/)/.test(campaign.ctaTarget) ? campaign.ctaTarget : '/servicos';
  return <article className="overflow-hidden border border-border bg-background">
    {campaign.imageUrl && <div className="aspect-[16/9] overflow-hidden"><Photo src={campaign.imageUrl} label={campaign.title} alt={campaign.imageAlt || campaign.title} className="h-full w-full"/></div>}
    <div className="p-7"><p className="text-xs tracking-[0.25em] text-gold-deep">{campaign.campaignType==='INSTITUTIONAL'?'NOVIDADE':campaign.campaignType==='THEMATIC'?'CAMPANHA ESPECIAL':'PROMOÇÃO'}</p>
      <h3 className="mt-3 font-serif text-2xl italic">{campaign.title}</h3>
      {campaign.description && <p className="mt-3 whitespace-pre-wrap text-sm font-light leading-7 text-muted-foreground">{campaign.description}</p>}
      {campaign.ctaLabel && <Link to={target} className="mt-6 inline-block border-b border-primary pb-1 text-sm hover:text-gold-deep">{campaign.ctaLabel} →</Link>}
    </div>
  </article>;
}
export function CampaignsPreview() {
  const {campaigns,loading}=useCampaigns();
  if(!loading && campaigns.length===0) return null;
  return <section className="bg-card px-6 py-16 md:py-24" aria-labelledby="campanhas-title"><SectionTitle overline="NOVIDADES" id="campanhas-title">Campanhas e promoções</SectionTitle>
    {loading ? <p className="text-center text-muted-foreground">A carregar campanhas…</p> : <><div className="mx-auto mt-10 grid max-w-6xl gap-5 md:grid-cols-3">{campaigns.slice(0,3).map(c=><CampaignCard key={c.id} campaign={c}/>)}</div><div className="mt-9 text-center"><Link to="/campanhas" className="border-b border-primary pb-1 text-sm">Ver todas as campanhas →</Link></div></>}
  </section>;
}
