import { Link } from 'react-router-dom';
import { User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DesktopNav } from '@/components/DesktopNav';
import { Logo } from '@/components/Logo';
import { MobileNav } from '@/components/MobileNav';
import { useAuth } from '@/lib/auth';

export function Header() {
  const { session } = useAuth();

  return (
    <header className="sticky top-0 z-50 grid h-20 grid-cols-[1fr_auto_1fr] items-center border-b border-border bg-background/95 px-4 backdrop-blur-md sm:h-24 sm:px-8 lg:px-24">
      <a
        href="#conteudo"
        className="absolute top-2 left-[-999px] z-10 bg-card px-3 py-2 text-sm focus:left-2"
      >
        Saltar para o conteúdo
      </a>

      <div className="flex items-center">
        <MobileNav />
        <DesktopNav className="hidden lg:flex" />
      </div>

      <Link to="/" className="justify-self-center" aria-label="Página inicial">
        <Logo />
      </Link>

      <div className="flex items-center gap-2 justify-self-end">
        <Link
          to={session ? '/painel' : '/entrada'}
          className="p-2 transition-colors hover:text-gold-deep"
          aria-label={session ? 'O meu painel' : 'Entrada das colaboradoras'}
          title={session ? 'O meu painel' : 'Entrada das colaboradoras'}
        >
          <User size={20} strokeWidth={1.4} />
        </Link>
        <Button asChild size="sm" className="hidden sm:inline-flex">
          <Link to="/reservar">Reservar</Link>
        </Button>
      </div>
    </header>
  );
}
