import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Photo } from '@/components/Photo';
import { useCatalog } from '@/lib/catalog';
import { cn } from '@/lib/utils';
import {areaPath,categoryArea,treatmentAreas} from '@/lib/treatment-navigation';

const linkClass = 'py-4 text-xs font-light tracking-widest underline-offset-4 hover:text-gold-deep hover:underline';

export function DesktopNav({ className }: { className?: string }) {
  const { categories } = useCatalog();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    timer.current = setTimeout(() => setOpen(false), 200);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <nav className={cn('flex items-center gap-10', className)} aria-label="Principal">
      <div className="static" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) hide(); }}>
        <Link to="/servicos" onClick={() => setOpen(false)} className={cn(linkClass, open && 'text-gold-deep underline')} aria-expanded={open} aria-controls="header-service-categories">
          SERVIÇOS
        </Link>

        {/* Painel com as categorias, como a loja no site da Sofia */}
        <div
          id="header-service-categories"
          className={cn(
            'absolute inset-x-0 top-full border-b border-border bg-white shadow-sm transition-all duration-200 motion-reduce:transition-none',
            open ? 'visible translate-y-0 opacity-100' : 'invisible pointer-events-none -translate-y-4 opacity-0',
          )}
        >
          <div className="mx-auto grid max-w-[100rem] grid-cols-6 gap-6 px-8 py-10 lg:px-24">
            {treatmentAreas.map((area) => (
              <Link
                key={area.key}
                to={areaPath(area.key)}
                onClick={() => setOpen(false)}
                className="group/item flex min-w-0 flex-col items-center gap-4 text-center text-[#795A37] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#93714B]"
              >
                <div className="h-28 w-28 shrink-0 overflow-hidden rounded-full border-2 border-white shadow-sm xl:h-32 xl:w-32">
                  <Photo
                    src={categories.find(category=>categoryArea(category)?.key===area.key)?.imageUrl ?? (area.key==='medicina-tradicional-chinesa'?'/images/categorias/medicinatradicionalchinesa.png':area.key==='estetica-avancada'?'/images/categorias/esteticaavancada.png':null)}
                    alt={area.name}
                    label={area.name}
                    className="h-full w-full transition-transform duration-300 group-hover/item:scale-105 group-focus-visible/item:scale-105 motion-reduce:transition-none"
                  />
                </div>
                <span className="max-w-44 text-xs font-normal leading-relaxed tracking-widest">{area.name.toUpperCase()}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <Link to="/campanhas" className={linkClass}>CAMPANHAS</Link>
      <Link to="/reservar" className={linkClass}>
        MARCAÇÃO
      </Link>
    </nav>
  );
}
