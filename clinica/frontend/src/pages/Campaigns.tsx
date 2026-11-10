import { Link } from 'react-router-dom';
import { SectionTitle } from '@/components/SectionTitle';
import { CampaignCard, useCampaigns } from '@/components/CampaignsPreview';
export default function Campaigns() {
  const {campaigns,loading,error}=useCampaigns();
  return <section className="mx-auto min-h-[60vh] max-w-6xl px-6 py-16 md:py-24">
    <SectionTitle overline="NOVIDADES DO CENTRO">Campanhas e promoções</SectionTitle>
    {loading && <p className="text-center">A carregar campanhas…</p>}
    {error && <p role="alert" className="text-center text-muted-foreground">{error}</p>}
    {!loading && !error && campaigns.length===0 && <div className="mx-auto mt-10 max-w-2xl border-y border-gold/60 px-6 py-12 text-center"><h2 className="font-serif text-3xl italic">Sem campanhas ativas</h2><p className="mt-5 text-muted-foreground">Neste momento não existem campanhas ou promoções publicadas.</p><Link to="/servicos" className="mt-8 inline-block border-b border-primary pb-1 text-sm">Explorar os serviços →</Link></div>}
    <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{campaigns.map(c=><CampaignCard key={c.id} campaign={c}/>)}</div>
  </section>;
}
