import { useEffect, useState } from 'react';
import { CampaignsPreview } from '@/components/CampaignsPreview';
import { Link } from 'react-router-dom';
import { Phone, MapPin, ChevronLeft, ChevronRight } from 'lucide-react';
import BounceCards from '@/components/BounceCards';
import { useCookieConsent } from '@/components/CookieConsent';
import { InstagramIcon } from '@/components/InstagramIcon';
import { Photo } from '@/components/Photo';
import { SectionTitle } from '@/components/SectionTitle';
import { Button } from '@/components/ui/button';
import { useCatalog } from '@/lib/catalog';
import { site } from '@/lib/site';
import { getPopularServices, type Service } from '@/lib/api';
import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, Navigation, Autoplay } from 'swiper/modules';
import '@/styles/home-banner.css';

function Hero() {
  const [reducedMotion,setReducedMotion]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReducedMotion(media.matches);
    media.addEventListener('change',update);
    return()=>media.removeEventListener('change',update);
  },[]);
  return (
    <section className="w-full overflow-hidden bg-card" aria-label="Banners em destaque">
      <h1 className="sr-only">{site.name} — {site.tagline}</h1>
      <Swiper key={String(reducedMotion)} modules={[Navigation,Autoplay,A11y]} spaceBetween={0} slidesPerView={1} navigation
        autoplay={reducedMotion?false:{delay:5000,disableOnInteraction:false,pauseOnMouseEnter:true}} loop speed={reducedMotion?0:300}
        a11y={{prevSlideMessage:'Banner anterior',nextSlideMessage:'Banner seguinte',slideLabelMessage:'Banner {{index}} de {{slidesLength}}'}}
        className="home-banner h-140 md:h-125 lg:h-180">
        {site.images.homeBanners.map((banner,index)=><SwiperSlide key={banner.src}>
          <div className="relative h-full w-full"><Photo src={banner.src} alt={banner.alt} loading={index===0?'eager':'lazy'} fetchPriority={index===0?'high':'auto'} className="absolute inset-0 h-full w-full"/></div>
        </SwiperSlide>)}
      </Swiper>
    </section>
  );
}

function Intro() {
  return (
    <section id="juliana" className="bg-[#F5EFE6]">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 md:grid-cols-[2fr_3fr] md:gap-16 md:py-24">
        <div className="mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-full border-8 border-white">
          <Photo src={site.images.owner} alt="Juliana Gonçalves" label="Juliana Gonçalves" className="h-full w-full" />
        </div>
        <div>
        
          <p className="font-script text-5xl text-gold-deep md:text-6xl">by Juliana Gonçalves</p>
          <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-muted-foreground md:text-lg">
            Três áreas de cuidado no mesmo centro: medicina tradicional chinesa e terapias, estética avançada e rituais estéticos. Escolha o serviço, veja as horas livres e marque online. Se preferir, vamos a sua casa.
          </p>
        </div>
      </div>
    </section>
  );
}

const homeCategories = [
  { name: 'Medicina Tradicional Chinesa', catalogNames: ['Medicina Tradicional Chinesa', 'Medicina Tradicional Chinesa e Terapias'], imageUrl: '/images/categorias/medicinatradicionalchinesa.png' },
  { name: 'Estética Avançada', catalogNames: ['Estética Avançada'], imageUrl: '/images/categorias/esteticaavancada.png' },
  { name: 'Tratamentos Corporais', catalogNames: ['Tratamentos Corporais'], imageUrl: '/images/categorias/tratamentoscorporais.png' },
];

/** As três categorias da homepage são fixas; as ligações usam o catálogo quando disponível. */
function Services() {
  const { categories } = useCatalog();
  return (
    <section id="servicos" className="bg-white px-6 py-16 md:py-24" aria-labelledby="servicos-title">
      <SectionTitle overline="OS NOSSOS" id="servicos-title" showDivider={false}>Cuidados e tratamentos</SectionTitle>
      <div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-3 md:gap-8">
        {homeCategories.map(category => {
          const catalogCategory = categories.find(item => category.catalogNames.some(name => name.toLocaleLowerCase('pt-PT') === item.name.toLocaleLowerCase('pt-PT')));
          return <Link key={category.name} to={catalogCategory ? `/servicos/categoria/${catalogCategory.id}` : '/servicos'} className="group flex min-w-0 flex-col items-center text-center">
            <div className="aspect-square w-full max-w-72 overflow-hidden rounded-full border-8 border-white shadow-sm md:max-w-80">
              <Photo src={category.imageUrl} alt={category.name} label={category.name} className="h-full w-full transition-transform duration-500 group-hover:scale-105"/>
            </div>
            <h3 className="mt-6 max-w-xs text-lg font-medium text-[#795A37] underline underline-offset-4 md:text-xl">{category.name}</h3>
          </Link>;
        })}
      </div>
      <div className="mt-12 text-center"><Button asChild variant="outline"><Link to="/servicos">Ver todos os serviços</Link></Button></div>
    </section>
  );
}

function PopularServices() {
  const [services,setServices]=useState<Service[]>([]);
  useEffect(()=>{
    let active=true;
    getPopularServices().then(items=>{if(active)setServices(items);}).catch(()=>{if(active)setServices([]);});
    return()=>{active=false;};
  },[]);
  // A popularidade vem de reservas reais; não preencher a grelha com um ranking fictício.
  if(!services.length)return null;
  return <section id="mais-reservados" className="bg-white px-6 py-16 md:py-24" aria-labelledby="popular-title">
    <SectionTitle overline="OS SERVIÇOS" id="popular-title">Mais Marcados</SectionTitle>
    <div className="flex w-full items-center gap-2 sm:gap-4">
      <button type="button" className="popular-services-prev flex h-10 w-8 shrink-0 items-center justify-center text-[#93714B] transition-colors hover:text-[#795A37] disabled:cursor-default disabled:opacity-30" aria-label="Serviços anteriores"><ChevronLeft size={26} strokeWidth={1.5}/></button>
      <Swiper modules={[Navigation,A11y]} navigation={{prevEl:'.popular-services-prev',nextEl:'.popular-services-next'}}
        slidesPerView={1} spaceBetween={24} breakpoints={{640:{slidesPerView:2},1024:{slidesPerView:2.5}}}
        watchOverflow a11y={{prevSlideMessage:'Serviços anteriores',nextSlideMessage:'Serviços seguintes',slideLabelMessage:'Serviço {{index}} de {{slidesLength}}'}}
        className="popular-services-carousel min-w-0 flex-1">
        {services.map(service=><SwiperSlide key={service.id}>
          <article className="flex min-w-0 flex-col items-center text-center">
            <Link to={`/reservar?servico=${service.id}`} aria-label={`Ver ${service.name}`} className="block w-full max-w-56">
              <Photo src={service.imageUrl} alt={service.name} label={service.name} className="aspect-square w-full"/>
            </Link>
            <div className="flex w-full max-w-56 flex-col items-center pt-5">
              <h3 className="text-base font-medium text-[#795A37]">{service.name}</h3>
              {service.description&&<p className="mt-2 line-clamp-2 text-sm font-light leading-6 text-muted-foreground">{service.description}</p>}
              <Button asChild className="mt-5 w-full bg-[#93714B] text-white hover:bg-[#795A37]"><Link to={`/reservar?servico=${service.id}`} aria-label={`Reservar ${service.name}`}>Reservar</Link></Button>
            </div>
          </article>
        </SwiperSlide>)}
      </Swiper>
      <button type="button" className="popular-services-next flex h-10 w-8 shrink-0 items-center justify-center text-[#93714B] transition-colors hover:text-[#795A37] disabled:cursor-default disabled:opacity-30" aria-label="Serviços seguintes"><ChevronRight size={26} strokeWidth={1.5}/></button>
    </div>
  </section>;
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
    <section id="contactos" className="bg-white px-4 py-16 md:py-24" aria-labelledby="contactos-title">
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
      <Services />
      <Intro />
      <CampaignsPreview />
      <PopularServices />
      <Space />
      <Contacts />
    </>
  );
}
