import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronUp, Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import {areaPath,treatmentAreas} from '@/lib/treatment-navigation';

const itemClass = 'text-base font-light tracking-wider underline-offset-4 hover:underline';

export function MobileNav() {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname, location.search, location.hash]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Fechar menu' : 'Abrir menu'}
        aria-expanded={open}
        className="p-2"
      >
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>

      {open && (
        <div className="fixed inset-x-0 top-20 z-50 h-[calc(100vh-5rem)] overflow-y-auto border-t border-border bg-background px-8 py-8 sm:top-24 sm:h-[calc(100vh-6rem)]">
          <nav className="flex flex-col gap-6" aria-label="Principal">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <Link to="/servicos" onClick={() => setOpen(false)} className={itemClass}>
                  SERVIÇOS
                </Link>
                <button
                  type="button"
                  onClick={() => setServicesOpen((v) => !v)}
                  aria-label={servicesOpen ? 'Recolher categorias de serviços' : 'Expandir categorias de serviços'}
                  aria-expanded={servicesOpen}
                  className="p-2"
                >
                  {servicesOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
              </div>
              {servicesOpen && (
                <div className="ml-1 flex flex-col gap-3 border-l border-gold pl-4">
                  {treatmentAreas.map((area) => (
                    <Link
                      key={area.key}
                      to={areaPath(area.key)}
                      className="text-sm font-light tracking-wider underline-offset-4 hover:underline"
                    >
                      {area.name.toUpperCase()}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <Link to="/campanhas" className={itemClass}>CAMPANHAS</Link>
            <Link to="/reservar" className={itemClass}>
              MARCAÇÃO
            </Link>
            {session && <Link to="/painel" className="mt-4 border-t border-border pt-6 text-sm text-muted-foreground underline underline-offset-4">
              Painel administrativo
            </Link>}
          </nav>
        </div>
      )}
    </div>
  );
}
