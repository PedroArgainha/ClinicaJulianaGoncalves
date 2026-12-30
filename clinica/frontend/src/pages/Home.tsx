import { useEffect, useState } from 'react';
import { CampaignsPreview } from '@/components/CampaignsPreview';
import { Link } from 'react-router-dom';
import { Phone, MapPin, ArrowRight } from 'lucide-react';
import BounceCards from '@/components/BounceCards';
import { useCookieConsent } from '@/components/CookieConsent';
import { InstagramIcon } from '@/components/InstagramIcon';
import { Photo } from '@/components/Photo';
import { SectionTitle } from '@/components/SectionTitle';
import { Button } from '@/components/ui/button';
import { useCatalog } from '@/lib/catalog';
import { site } from '@/lib/site';
import { cn } from '@/lib/utils';
import {areaImages,areaPath,treatmentAreas} from '@/lib/treatment-navigation';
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
      <Swiper key={String(reducedMotion)} modules={[Navigation,Autoplay,A11y]} spaceBetween={0} slidesPerView={1} allowTouchMove navigation
        autoplay={reducedMotion?false:{delay:5000,disableOnInteraction:false,pauseOnMouseEnter:window.matchMedia('(hover: hover) and (pointer: fine)').matches}} loop speed={reducedMotion?0:300}
        a11y={{prevSlideMessage:'Banner anterior',nextSlideMessage:'Banner seguinte',slideLabelMessage:'Banner {{index}} de {{slidesLength}}'}}
        className="home-banner h-140 md:h-125 lg:h-180">
        {site.images.homeBanners.map((banner,index)=><SwiperSlide key={banner.src}>
          <div className="relative h-full w-full bg-[#211309]">
            <picture>
              {banner.mobileSrc && <source media="(max-width: 767.98px)" srcSet={banner.mobileSrc}/>}
              <Photo src={banner.src} alt={banner.alt} loading={index===0?'eager':'lazy'} fetchPriority={index===0?'high':'auto'}
                className={cn('absolute inset-0 h-full w-full', banner.title && 'object-[72%_center] md:object-center')}/>
            </picture>
            {banner.title && (
              <div className="absolute inset-0 flex items-end justify-center bg-linear-to-t from-black/85 via-black/20 to-transparent px-10 pb-14 md:items-center md:justify-start md:bg-linear-to-r md:from-black/70 md:via-black/10 md:to-transparent md:pb-0 md:pl-[8%]">
                <div className="max-w-xl text-center text-[#F5D4A4] md:w-[52%] md:text-left">
                  <p className="font-script text-5xl leading-tight sm:text-6xl lg:text-7xl xl:text-8xl">{banner.title}</p>
                  <p className="mt-4 font-sans text-sm leading-relaxed md:text-base lg:text-xl">{banner.subtitle}</p>
                </div>
              </div>
            )}
          </div>
        </SwiperSlide>)}
      </Swiper>
      <div className="bg-white px-6 py-5 lg:hidden">
        <Button asChild className="h-12 w-full bg-[#93714B] text-white hover:bg-[#795A37] hover:text-white">
          <Link to="/reservar" className="gap-3">AGENDAR AGORA<ArrowRight size={20} aria-hidden="true"/></Link>
        </Button>
      </div>
    </section>
  );
}

function Intro() {
  return (
    <section id="juliana" className="bg-[#F5EFE6]">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 md:grid-cols-[2fr_3fr] md:gap-16 md:py-28">
        <div className="mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-full border-8 border-white">
          <Photo src={site.images.owner} alt="Juliana Gonçalves" label="Juliana Gonçalves" className="h-full w-full" />
        </div>
        <div>
        
          <p className="text-center font-script text-5xl text-gold-deep md:text-left md:text-6xl">by Juliana Gonçalves</p>
          <div className="mt-4 max-w-[52ch] space-y-4 text-base leading-relaxed text-muted-foreground md:text-lg">
            <p>Formada em Medicina Tradicional Chinesa e com formação complementar em terapias integrativas e estética avançada, acredito numa abordagem personalizada, que valoriza o equilíbrio entre a saúde, a beleza e o bem-estar.</p>
            <p>Criei um espaço onde o conhecimento, a inovação tecnológica e o cuidado humano se encontram, proporcionando experiências e tratamentos adaptados às necessidades de cada pessoa.</p>
            <p>A minha missão é cuidar de forma diferenciada, com profissionalismo, dedicação e respeito pela individualidade de quem confia em nós.</p>
            <p>Mais do que cuidar da beleza, cuidamos de si como um todo.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

const homeCategories=treatmentAreas.map(area=>({...area,imageUrl:areaImages[area.key]}));

/** As seis categorias da homepage são fixas; as ligações usam o catálogo quando disponível. */
function Services() {
  const { categories } = useCatalog();
  return (
    <section id="servicos" className="bg-white px-6 pt-12 pb-12 md:pt-16 md:pb-16" aria-labelledby="servicos-title">
      <SectionTitle overline="OS NOSSOS" id="servicos-title" showDivider={false}><span className="text-[#93714B]">Serviços e Tratamentos</span></SectionTitle>
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-3 md:gap-x-8">
        {homeCategories.map(category => {
          const catalogCategory = categories.find(item => category.aliases.some(name => name.toLocaleLowerCase('pt-PT') === item.name.toLocaleLowerCase('pt-PT')));
          return <Link key={category.name} to={areaPath(category.key)} className="group flex min-w-0 flex-col items-center text-center">
            <div className="aspect-square w-full max-w-72 overflow-hidden rounded-full border-8 border-white shadow-sm md:max-w-80">
              <Photo src={category.imageUrl ?? catalogCategory?.imageUrl} alt={category.name} label={category.name} className="h-full w-full transition-transform duration-500 group-hover:scale-105"/>
            </div>
            <h3 className="mt-6 max-w-xs text-lg font-medium text-[#795A37] md:text-xl">{category.name}</h3>
          </Link>;
        })}
      </div>
      <div className="mt-12 text-center"><Button asChild className="bg-[#93714B] text-white hover:bg-[#795A37] hover:text-white"><Link to="/servicos">Ver todos os serviços</Link></Button></div>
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
    <section id="espaco" className="overflow-hidden bg-card px-4 py-12 md:py-16" aria-labelledby="espaco-title">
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

      <div className="md:hidden">
        <Swiper modules={[Navigation,A11y]} slidesPerView={1.1} centeredSlides spaceBetween={16} loop={site.images.space.length>1} navigation allowTouchMove
          a11y={{prevSlideMessage:'Fotografia anterior',nextSlideMessage:'Fotografia seguinte',slideLabelMessage:'Fotografia {{index}} de {{slidesLength}}'}}
          className="space-carousel">
          {site.images.space.map(img=><SwiperSlide key={img.src}><Photo src={img.src} alt={img.label} label={img.label} className="aspect-square w-full"/></SwiperSlide>)}
        </Swiper>
      </div>
    </section>
  );
}

function Contacts() {
  const { allowGoogleMaps, enableGoogleMaps } = useCookieConsent();
  const [locId, setLocId] = useState<string>(site.locations[0].id);
  const loc = site.locations.find((l) => l.id === locId) ?? site.locations[0];
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(loc.mapQuery)}&output=embed`;
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc.mapQuery)}`;

  return (
    <section id="contactos" className="bg-white px-4 py-12 md:py-16" aria-labelledby="contactos-title">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row">
        <div className="flex w-full flex-col md:w-1/2">
          <div className="flex w-full flex-col justify-center gap-10 bg-white p-8 md:p-12">
            <h2 id="contactos-title" className="text-2xl font-medium tracking-tight text-zinc-900">INFORMAÇÕES DE CONTACTO</h2>
            <div className="space-y-8">
              <div>
                <div className="mb-2 flex items-center gap-3"><Phone className="h-5 w-5 shrink-0 text-[#93714B]" strokeWidth={1.5}/><h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#93714B]">{site.email?'Telefone & E-mail':'Telefone'}</h3></div>
                <div className="pl-8 text-base font-light text-zinc-500"><a href={site.phoneHref} className="transition-colors hover:text-[#93714B]">+351 {site.phone}</a>{site.email&&<a href={`mailto:${site.email}`} className="block break-words transition-colors hover:text-[#93714B]">{site.email}</a>}<p>{site.homeVisits}</p></div>
              </div>
              <div>
                <div className="mb-2 flex items-center gap-3"><MapPin className="h-5 w-5 shrink-0 text-[#93714B]" strokeWidth={1.5}/><h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#93714B]">Localização</h3></div>
                <div className="space-y-3 pl-8 text-base font-light text-zinc-500">{site.locations.map(l=><p key={l.id}>{l.line1}<br/>{l.line2}</p>)}</div>
              </div>
              <div>
                <h3 className="mb-3 font-medium uppercase tracking-tight text-zinc-900">Siga-nos nas redes sociais</h3>
                <div className="flex flex-wrap items-center gap-6">
                  {site.instagramUrl?<a href={site.instagramUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-zinc-400 transition-colors hover:text-[#93714B]"><InstagramIcon className="shrink-0 text-[#93714B]"/><span className="text-base font-light">Instagram</span></a>:<span className="flex items-center gap-2 text-zinc-400" aria-disabled="true"><InstagramIcon className="shrink-0 text-[#93714B]"/><span className="text-base font-light">Instagram</span></span>}
                  <a href={`https://wa.me/${site.phoneHref.replace(/\D/g,'')}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-zinc-400 transition-colors hover:text-[#93714B]">
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className="w-5 h-5 text-[#93714B]"
                        fill="currentColor"
                      >
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.198.297-.767.966-.94 1.164-.173.198-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.76-1.653-2.058-.173-.297-.018-.458.13-.606.135-.135.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.095 3.2 5.077 4.487.709.306 1.262.489 1.693.625.711.226 1.359.194 1.87.118.57-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.448 4.436-9.884 9.885-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.988c-.003 5.449-4.437 9.884-9.884 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.097.549 4.144 1.595 5.945L0 24l6.305-1.654a11.867 11.867 0 0 0 5.741 1.475h.005c6.555 0 11.89-5.335 11.893-11.893a11.82 11.82 0 0 0-3.48-8.44" />
                      </svg>
                    <span className="text-base font-light">WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
          <Button asChild size="lg" className="mt-10 h-auto w-full bg-[#93714B] px-12 py-5 text-base font-semibold text-white shadow-xl shadow-[#93714B]/20 transition-colors hover:bg-[#795A37] hover:text-white">
            <Link to="/reservar">Agendar Agora</Link>
          </Button>
        </div>

        <div className="flex w-full flex-col gap-3 md:w-1/2">
          {site.locations.length > 1 && <div className="flex gap-2" role="group" aria-label="Escolher o mapa">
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
          </div>}

          <div className="relative min-h-[26rem] flex-1 overflow-hidden border border-border bg-card">
            {allowGoogleMaps ? (
              <iframe
                title={`Mapa: ${loc.city}`}
                src={mapSrc}
                className="absolute inset-0 h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer"
                allowFullScreen
              />
            ) : (
              <div className="flex h-full min-h-[calc(26rem-2px)] flex-col items-center justify-center gap-5 p-6 text-center sm:p-8">
                <MapPin aria-hidden="true" size={28} className="text-[#93714B]" strokeWidth={1.5}/>
                <h3 className="font-serif text-2xl italic">Mapa interativo</h3>
                <p className="max-w-md text-sm leading-7 text-muted-foreground">
                  O mapa é fornecido pelo Google. Ao ativá-lo, poderão ser transmitidos dados para este fornecedor.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Button size="sm" className="bg-[#93714B] text-white hover:bg-[#795A37] hover:text-white" onClick={enableGoogleMaps}>
                    Carregar Google Maps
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
      <Space />
      <Contacts />
    </>
  );
}
