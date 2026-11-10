import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronUp, Menu, X } from 'lucide-react';
import { useCatalog } from '@/lib/catalog';
import { useAuth } from '@/lib/auth';

const itemClass = 'text-base font-light tracking-wider underline-offset-4 hover:underline';

export function MobileNav() {
  const { categories } = useCatalog();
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
              <button
                type="button"
                onClick={() => setServicesOpen((v) => !v)}
                aria-expanded={servicesOpen}
                className="flex w-full items-center justify-between text-left text-base font-light tracking-wider"
              >
                SERVIÇOS
                {servicesOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {servicesOpen && (
                <div className="ml-1 flex flex-col gap-3 border-l border-gold pl-4">
                  {categories.map((c) => (
                    <Link
                      key={c.id}
                      to={`/servicos/categoria/${c.id}`}
                      className="text-sm font-light tracking-wider underline-offset-4 hover:underline"
                    >
                      {c.name.toUpperCase()}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <Link to="/campanhas" className={itemClass}>CAMPANHAS</Link>
            <Link to="/espaco" className={itemClass}>
              O ESPAÇO
            </Link>
            <Link to="/contactos" className={itemClass}>
              CONTACTOS
            </Link>
            <Link to="/reservar" className={itemClass}>
              MARCAÇÃO
            </Link>
            <Link to={session ? '/painel' : '/entrada'} className="mt-4 border-t border-border pt-6 text-sm text-muted-foreground underline underline-offset-4">
              {session ? 'O meu painel' : 'Entrada das colaboradoras'}
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
