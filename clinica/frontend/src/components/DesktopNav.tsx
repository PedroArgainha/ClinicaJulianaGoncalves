import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Photo } from '@/components/Photo';
import { useCatalog } from '@/lib/catalog';
import { cn } from '@/lib/utils';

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
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <nav className={cn('flex items-center gap-10', className)} aria-label="Principal">
      <div className="static" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
        <Link to="/servicos" className={cn(linkClass, open && 'text-gold-deep underline')} aria-expanded={open}>
          SERVIÇOS
        </Link>

        {/* Painel com as categorias, como a loja no site da Sofia */}
        <div
          className={cn(
            'fixed inset-x-0 top-20 -z-10 border-t border-border bg-card shadow-lg transition-all duration-300 sm:top-24',
            open ? 'visible translate-y-0 opacity-100' : 'invisible pointer-events-none -translate-y-4 opacity-0',
          )}
        >
          <div className="mx-auto flex max-w-[100rem] justify-start gap-12 px-8 py-10 lg:px-24">
            {categories.map((c) => (
              <Link
                key={c.id}
                to={`/servicos/categoria/${c.id}`}
                onClick={() => setOpen(false)}
                className="group/item flex w-44 flex-col gap-3"
              >
                <div className="h-28 w-44 overflow-hidden border-b-4 border-transparent transition-colors group-hover/item:border-gold">
                  <Photo
                    src={c.imageUrl}
                    alt={c.name}
                    label={c.name}
                    className="h-full w-full transition-transform duration-500 group-hover/item:scale-105"
                  />
                </div>
                <span className="text-xs font-medium tracking-widest">{c.name.toUpperCase()}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <Link to="/campanhas" className={linkClass}>CAMPANHAS</Link>
      <Link to="/espaco" className={linkClass}>
        O ESPAÇO
      </Link>
      <Link to="/contactos" className={linkClass}>
        CONTACTOS
      </Link>
      <Link to="/reservar" className={linkClass}>
        MARCAÇÃO
      </Link>
    </nav>
  );
}
