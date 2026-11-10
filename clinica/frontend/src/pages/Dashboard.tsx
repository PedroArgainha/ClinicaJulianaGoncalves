import { Link, Navigate, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Clock3,
  Users,
  Megaphone,
  Package,
  Bell,
  Settings,
  LogOut,
  Scissors,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';

// Mantemos as rotas que existem em App.tsx.
// owner: true restringe a aba à proprietária.
const nav = [
  { to: '/painel', label: 'Visão geral', icon: BarChart3, end: true },
  { to: '/painel/agenda', label: 'Agenda geral', icon: CalendarDays },
  { to: '/painel/reservas', label: 'Marcações', icon: ClipboardList },
  { to: '/painel/horarios', label: 'Horários', icon: Clock3 },
  { to: '/painel/servicos', label: 'Serviços', icon: Scissors, owner: true },
  { to: '/painel/equipa', label: 'Colaboradoras', icon: Users, owner: true },
  { to: '/painel/packs', label: 'Packs', icon: Package, owner: true },
  { to: '/painel/campanhas', label: 'Campanhas', icon: Megaphone, owner: true },
  { to: '/painel/notificacoes', label: 'Notificações', icon: Bell, owner: true },
  { to: '/painel/definicoes', label: 'Definições', icon: Settings, owner: true },
];

export default function Dashboard() {
  const { session, signOut } = useAuth();

  if (!session) {
    return <Navigate to="/entrada" replace />;
  }

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* MENU LATERAL — visual inspirado no backoffice da Sofia */}
      <aside className="border-b border-[#DED0BF] bg-[#F5EFE6] lg:min-h-screen lg:border-b-0 lg:border-r">
        <h1 className="px-7 pb-7 pt-10 text-[15px] font-semibold uppercase tracking-[0.18em] text-[#A68B65]">
          Painel de Gestão
        </h1>

        <nav
          aria-label="Secções do painel de gestão"
          className="flex flex-col"
        >
          {nav
            .filter((item) => !item.owner || session.role === 'OWNER')
            .map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  [
                    'flex min-h-[76px] items-center gap-6 border-l-[5px] px-7',
                    'text-[19px] transition-colors duration-200',
                    isActive
                      ? 'border-[#947348] bg-[#E8DCC9] font-semibold text-[#795A37]'
                      : 'border-transparent font-normal text-[#795A37] hover:bg-[#EEE4D6]',
                  ].join(' ')
                }
              >
                <Icon
                  aria-hidden="true"
                  size={27}
                  strokeWidth={1.6}
                  className="shrink-0 text-[#98754A]"
                />
                <span>{label}</span>
              </NavLink>
            ))}
        </nav>

        {/* OPÇÕES DE SESSÃO */}
        <div className="flex flex-col items-start gap-4 px-7 pb-10 pt-10">
          <p className="text-sm text-[#795A37]">
            {session.name} · {session.role === 'OWNER' ? 'Proprietária' : 'Colaboradora'}
          </p>

          <button
            type="button"
            onClick={signOut}
            className="flex items-center gap-3 text-sm text-[#795A37] transition-colors hover:text-[#4F3521]"
          >
            <LogOut aria-hidden="true" size={18} strokeWidth={1.6} />
            Terminar sessão
          </button>

          <Link
            to="/"
            className="text-sm text-[#795A37] underline underline-offset-4 hover:text-[#4F3521]"
          >
            Voltar ao site
          </Link>
        </div>
      </aside>

      {/* CONTEÚDO DAS PÁGINAS — fundo branco */}
      <section className="min-w-0 min-h-screen bg-white px-6 py-10 text-[#161412] sm:px-8 lg:px-12">
        <Outlet />
      </section>
    </div>
  );
}