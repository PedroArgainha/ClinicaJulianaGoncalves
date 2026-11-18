import { Link, Navigate, NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, ClipboardList, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import '@/styles/backoffice.css';

const navItems = [
  { to: '/painel', label: 'Visão geral', icon: LayoutDashboard, end: true },
  { to: '/painel/agenda', label: 'Agenda geral', icon: CalendarDays },
  { to: '/painel/reservas', label: 'Marcações', icon: ClipboardList },
];

/** Layout e sidebar adaptados diretamente da organização visual do backoffice da Sofia. */
export default function Dashboard() {
  const { session, signOut } = useAuth();
  if (!session) return <Navigate to="/entrada" replace />;

  return (
    <div className="clinic-backoffice">
      <aside className="clinic-sidebar">
        <div className="clinic-sidebar-top">
          <span className="clinic-sidebar-title">Painel de Gestão</span>
          <nav aria-label="Secções do painel de gestão">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `clinic-sidebar-link${isActive ? ' active' : ''}`}>
                <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="clinic-sidebar-footer">
          <span className="clinic-sidebar-user">{session.name}</span>
          <button type="button" className="clinic-sidebar-link" onClick={signOut}>
            <LogOut size={18} strokeWidth={1.5} /> Terminar sessão
          </button>
          <Link to="/" className="clinic-sidebar-link">Voltar ao site</Link>
        </div>
      </aside>
      <main className="clinic-backoffice-content"><Outlet /></main>
    </div>
  );
}
