import { Link } from 'react-router-dom';
import { CalendarDays, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DesktopNav } from '@/components/DesktopNav';
import { Logo } from '@/components/Logo';
import { MobileNav } from '@/components/MobileNav';
import { HeaderSearch } from '@/components/HeaderSearch';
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
        <div className="hidden lg:block"><HeaderSearch /></div>
        <Link
          to={session ? '/painel' : '/reservar'}
          className="inline-flex h-11 w-11 items-center justify-center text-gold-deep transition-colors hover:text-[#795A37] lg:hidden"
          aria-label={session ? 'O meu painel' : 'Efetue a sua marcação'}
          title={session ? 'O meu painel' : 'Efetue a sua marcação'}
        >
          {session ? <User size={23} strokeWidth={1.5}/> : <CalendarDays size={23} strokeWidth={1.5}/>}
        </Link>
        <Link
          to={session ? '/painel' : '/entrada'}
          className="hidden p-2 transition-colors hover:text-gold-deep lg:inline-flex"
          aria-label={session ? 'O meu painel' : 'Entrada das colaboradoras'}
          title={session ? 'O meu painel' : 'Entrada das colaboradoras'}
        >
          <User size={20} strokeWidth={1.4} />
        </Link>
        <Button asChild size="sm" className="hidden h-10 bg-[#93714B] px-5 text-[14px] font-semibold tracking-[0.05em] text-white hover:bg-[#795A37] hover:text-white lg:inline-flex">
          <Link to="/reservar">AGENDAR AGORA</Link>
        </Button>
      </div>
    </header>
  );
}
