import { Link } from 'react-router-dom';
import { SectionTitle } from '@/components/SectionTitle';
import { CampaignPresentation, useCampaigns } from '@/components/CampaignsPreview';

export default function Campaigns() {
  const {campaigns,loading,error}=useCampaigns();
  return <section className="min-h-[60vh] bg-white px-6 py-16 md:py-24"><div className="mx-auto max-w-6xl">
    <SectionTitle overline="NOVIDADES DO CENTRO"><span className="text-[#93714B]">Campanhas e promoções</span></SectionTitle>
    {loading&&<p className="text-center">A carregar campanha…</p>}
    {error&&<p role="alert" className="text-center text-muted-foreground">{error}</p>}
    {!loading&&!error&&!campaigns.length&&<div className="mx-auto mt-10 max-w-2xl border-y border-gold/60 px-6 py-12 text-center"><h2 className="font-sans text-3xl">Sem campanhas ativas</h2><p className="mt-5 text-muted-foreground">Neste momento não existem campanhas publicadas.</p><Link to="/servicos" className="mt-8 inline-block border-b border-primary pb-1 text-sm">Explorar os serviços →</Link></div>}
    {campaigns.map(campaign=><div className="mt-10" key={campaign.id}><CampaignPresentation campaign={campaign}/></div>)}
  </div></section>;
}
