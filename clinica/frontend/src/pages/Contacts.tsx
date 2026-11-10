import { Link } from 'react-router-dom';
import { SectionTitle } from '@/components/SectionTitle';
import { useCookieConsent } from '@/components/CookieConsent';
import { site } from '@/lib/site';
export default function Contacts() {
  const {canUseExternalMedia,openPreferences}=useCookieConsent();
  const loc=site.locations[0];
  const query=encodeURIComponent(loc.mapQuery);
  return <div className="mx-auto max-w-6xl px-6 py-16 md:py-24">
    <SectionTitle overline="ESTAMOS AQUI PARA SI">Contactos</SectionTitle>
    <div className="mt-10 grid gap-8 md:grid-cols-2">
      <div className="bg-card p-8 md:p-12"><p className="text-xs tracking-[0.25em] text-gold-deep">CENTRO CLÍNICO</p><h2 className="mt-4 font-serif text-3xl italic">Juliana Gonçalves</h2>
        <h3 className="mt-10 text-xs tracking-widest text-gold-deep">MORADA</h3><address className="mt-2 font-light not-italic leading-8">{loc.line1}<br/>{loc.line2}</address>
        <h3 className="mt-8 text-xs tracking-widest text-gold-deep">TELEFONE</h3><a href={site.phoneHref} className="mt-2 block underline underline-offset-4">{site.phone}</a>
        <p className="mt-8 text-sm text-muted-foreground">{site.homeVisits}</p><Link to="/reservar" className="mt-10 inline-block border-b border-primary pb-2 text-sm tracking-wider">RESERVAR ONLINE →</Link>
      </div>
      <div className="flex min-h-[28rem] flex-col items-center justify-center bg-card text-center">
        {canUseExternalMedia?<iframe title="Localização da clínica em Guimarães" src={`https://www.google.com/maps?q=${query}&output=embed`} className="h-full min-h-[28rem] w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade"/>:<div className="p-8"><h3 className="font-serif text-2xl italic">Como chegar</h3><p className="mt-4 text-sm text-muted-foreground">Pode abrir a morada no Google Maps ou autorizar o conteúdo incorporado.</p><button onClick={openPreferences} className="mt-6 mr-4 underline underline-offset-4">Gerir cookies</button><a href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block underline underline-offset-4">Abrir mapa</a></div>}
      </div>
    </div>
  </div>;
}
