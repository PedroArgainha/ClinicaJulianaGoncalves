import { Link } from 'react-router-dom';
import { site } from '@/lib/site';

export function Footer() {
  return (
    <footer className="bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-[1.2fr_1fr_1fr] md:px-12">
        <div>
          <p className="text-xs font-light tracking-[0.3em] text-gold">CENTRO CLÍNICO</p>
          <p className="font-script text-4xl text-gold">Juliana Gonçalves</p>
          <p className="mt-4 max-w-[34ch] font-serif text-lg italic text-primary-foreground/80">{site.tagline}</p>
        </div>

        <div className="space-y-4 text-sm font-light">
          {site.locations.map((l) => (
            <p key={l.id}>
              <span className="block font-medium text-gold">{l.city}</span>
              {l.line1}
              <br />
              {l.line2}
            </p>
          ))}
        </div>

        <div className="space-y-2 text-sm font-light">
          <p>
            <a href={site.phoneHref} className="underline underline-offset-4 hover:text-gold">
              {site.phone}
            </a>
          </p>
          <p>{site.homeVisits}</p>
          <p className="pt-4">
            <Link to="/reservar" className="underline underline-offset-4 hover:text-gold">
              Reservar uma hora
            </Link>
          </p>
          <p>
            <Link to="/entrada" className="text-primary-foreground/60 underline underline-offset-4 hover:text-gold">
              Entrada das colaboradoras
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
