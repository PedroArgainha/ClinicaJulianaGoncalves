import { useState } from 'react';
import { CampaignsPreview } from '@/components/CampaignsPreview';
import { Link } from 'react-router-dom';
import { Phone, MapPin } from 'lucide-react';
import BounceCards from '@/components/BounceCards';
import { useCookieConsent } from '@/components/CookieConsent';
import { InstagramIcon } from '@/components/InstagramIcon';
import { Photo } from '@/components/Photo';
import { SectionTitle } from '@/components/SectionTitle';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/field';
import { useCatalog } from '@/lib/catalog';
import { site } from '@/lib/site';

function Hero() {
  return (
    <section className="grid min-h-[30rem] lg:grid-cols-2">
      <div className="order-2 flex flex-col justify-center px-6 py-14 sm:px-12 lg:order-1 lg:px-20 lg:py-20">
        <h1 className="max-w-[16ch] font-serif text-4xl italic leading-[1.1] sm:text-5xl lg:text-6xl">{site.tagline}</h1>
        <p className="mt-6 max-w-[40ch] text-lg font-light text-muted-foreground">
          Medicina tradicional chinesa, estética avançada e terapias energéticas, em Guimarães.{' '}
          {site.homeVisits}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Button asChild size="lg">
            <Link to="/reservar">Reservar uma hora</Link>
          </Button>
          <a href="#servicos" className="font-medium underline underline-offset-4 hover:text-gold-deep">
            Ver serviços
          </a>
        </div>
      </div>
      <div className="relative order-1 h-72 sm:h-96 lg:order-2 lg:h-auto">
        <Photo
          src={site.images.banner}
          alt="O interior do centro clínico"
          label="O nosso espaço"
          loading="eager"
          className="absolute inset-0 h-full w-full"
        />
      </div>
    </section>
  );
}

function Intro() {
  return (
    <section className="bg-card">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 md:grid-cols-[2fr_3fr] md:gap-16 md:py-24">
        <div className="mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden">
          <Photo src={site.images.owner} alt="Juliana Gonçalves" label="Juliana Gonçalves" className="h-full w-full" />
        </div>
        <div>
          <p className="font-script text-5xl text-gold-deep md:text-6xl">Juliana Gonçalves</p>
          <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-muted-foreground md:text-lg">
            Três áreas de cuidado no mesmo centro: medicina tradicional chinesa e terapias, estética avançada e rituais estéticos. Escolha o serviço, veja as horas livres e marque online. Se preferir, vamos a sua casa.
          </p>
        </div>
      </div>
    </section>
  );
}

function Services() {
  const { categories, services, loading, error } = useCatalog();
  return (
    <section id="servicos" className="px-4 py-16 md:py-24" aria-labelledby="servicos-title">
      <SectionTitle overline="DESCUBRA" id="servicos-title">As nossas áreas</SectionTitle>
      <p className="mx-auto mb-12 max-w-2xl text-center font-light leading-7 text-muted-foreground">
        Três formas de cuidar de si. Descubra os tratamentos, preços e durações de cada área.
      </p>
      {error && <Notice className="mx-auto max-w-3xl">{error}</Notice>}
      {loading && !error && <p className="text-center text-muted-foreground">A carregar categorias…</p>}
      <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3">
        {categories.map((category, index) => {
          const total = services.filter((s) => s.categoryId === category.id).length;
          return (
            <Link key={category.id} to={`/servicos/categoria/${category.id}`} className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold">
              <div className="relative aspect-[3/4] overflow-hidden bg-card">
                <Photo src={category.imageUrl} alt={category.name} label={category.name} className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-6 text-white">
                  <span className="mb-3 block text-xs tracking-[0.3em] text-white/75">0{index + 1} / 03</span>
                  <span className="block font-serif text-2xl italic leading-tight lg:text-3xl">{category.name}</span>
                  <span className="mt-3 block text-xs tracking-[0.15em] text-white/80">{total} {total === 1 ? 'TRATAMENTO' : 'TRATAMENTOS'} · EXPLORAR →</span>
                </span>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="mt-10 text-center"><Button asChild variant="outline"><Link to="/servicos">Explorar todos os serviços</Link></Button></div>
    </section>
  );
}

const bounceTransforms = [
  'rotate(5deg) translate(-150px)',
  'rotate(0deg) translate(-70px)',
  'rotate(-5deg)',
  'rotate(5deg) translate(70px)',
  'rotate(-5deg) translate(150px)',
];

function Space() {
  return (
    <section id="espaco" className="overflow-hidden bg-card px-4 py-16 md:py-24" aria-labelledby="espaco-title">
      <SectionTitle overline="CONHEÇA" id="espaco-title">
        O espaço
      </SectionTitle>

      <div className="hidden justify-center md:flex">
        <BounceCards
          images={site.images.space}
          containerWidth={760}
          containerHeight={340}
          animationDelay={0.4}
          animationStagger={0.08}
          easeType="elastic.out(1, 0.5)"
          transformStyles={bounceTransforms}
          enableHover
        />
      </div>

      {/* Em ecrãs pequenos a colagem não cabe: mostra-se uma grelha */}
      <ul className="mx-auto grid max-w-md grid-cols-2 gap-2 md:hidden">
        {site.images.space.slice(0, 4).map((img) => (
          <li key={img.src} className="aspect-square overflow-hidden">
            <Photo src={img.src} alt={img.label} label={img.label} className="h-full w-full" />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Contacts() {
  const { canUseExternalMedia, openPreferences } = useCookieConsent();
  const [locId, setLocId] = useState<string>(site.locations[0].id);
  const loc = site.locations.find((l) => l.id === locId) ?? site.locations[0];
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(loc.mapQuery)}&output=embed`;
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc.mapQuery)}`;

  const label = 'mb-2 flex items-center gap-3 text-xs font-semibold tracking-[0.2em] text-gold-deep';

  return (
    <section id="contactos" className="px-4 py-16 md:py-24" aria-labelledby="contactos-title">
      <SectionTitle overline="FALE CONNOSCO" id="contactos-title">
        Contactos
      </SectionTitle>

      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row">
        <div className="flex w-full flex-col md:w-1/2">
          <div className="space-y-8 bg-card p-8 md:p-12">
            <div>
              <h3 className={label}>
                <Phone size={18} strokeWidth={1.5} /> TELEFONE
              </h3>
              <p className="pl-8 font-light">
                <a href={site.phoneHref} className="underline underline-offset-4 hover:text-gold-deep">
                  {site.phone}
                </a>
              </p>
              <p className="pl-8 font-light text-muted-foreground">{site.homeVisits}</p>
            </div>

            <div>
              <h3 className={label}>
                <MapPin size={18} strokeWidth={1.5} /> ONDE ESTAMOS
              </h3>
              <div className="space-y-3 pl-8 font-light">
                {site.locations.map((l) => (
                  <p key={l.id}>
                    <span className="block font-medium">{l.city}</span>
                    {l.line1}
                    <br />
                    {l.line2}
                  </p>
                ))}
              </div>
            </div>

            <div>
              <h3 className={label}>
                <InstagramIcon /> INSTAGRAM
              </h3>
              <p className="pl-8 font-light">
                {site.instagramUrl ? (
                  <a
                    href={site.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 hover:text-gold-deep"
                  >
                    {site.instagramName}
                  </a>
                ) : (
                  site.instagramName
                )}
              </p>
            </div>
          </div>

          <Button asChild size="lg" className="mt-4 h-14 w-full">
            <Link to="/reservar">Agendar agora</Link>
          </Button>
        </div>

        <div className="flex w-full flex-col gap-3 md:w-1/2">
          <div className="flex gap-2" role="group" aria-label="Escolher o mapa">
            {site.locations.map((l) => (
              <Button
                key={l.id}
                size="sm"
                variant={l.id === loc.id ? 'default' : 'outline'}
                aria-pressed={l.id === loc.id}
                onClick={() => setLocId(l.id)}
              >
                {l.city}
              </Button>
            ))}
          </div>

          <div className="relative min-h-[26rem] flex-1 overflow-hidden bg-card">
            {canUseExternalMedia ? (
              <iframe
                title={`Mapa: ${loc.city}`}
                src={mapSrc}
                className="absolute inset-0 h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            ) : (
              <div className="flex h-full min-h-[26rem] flex-col items-center justify-center gap-5 p-8 text-center">
                <h3 className="font-serif text-2xl italic">Mapa bloqueado</h3>
                <p className="max-w-md text-sm leading-7 text-muted-foreground">
                  Para ver o Google Maps, autorize os conteúdos externos nas preferências de cookies.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Button size="sm" onClick={openPreferences}>
                    Gerir cookies
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href={mapLink} target="_blank" rel="noopener noreferrer">
                      Abrir no Google Maps
                    </a>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <Intro />
      <Services />
      <CampaignsPreview />
      <Space />
      <Contacts />
    </>
  );
}
