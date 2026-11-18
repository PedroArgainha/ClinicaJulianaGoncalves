"use client";

import { Link, useLocation } from "react-router-dom";
import { useBookingUpdates } from "@/lib/booking-updates";
import { useAuth } from "@/lib/auth";
import {
  LayoutDashboard, CalendarDays, ClipboardList, Clock3, Scissors, Users, Megaphone, LogOut,
} from "lucide-react";

const navItems: { label: string; href: string; icon: typeof Scissors; owner?: boolean; exact?: boolean }[] = [
  { label: "Visão geral", href: "/painel", icon: LayoutDashboard, exact: true },
  { label: "Agenda geral", href: "/painel/agenda", icon: CalendarDays },
  { label: "Marcações", href: "/painel/reservas", icon: ClipboardList },
  { label: "Serviços", href: "/painel/servicos", icon: Scissors, owner: true },
  { label: "Horários", href: "/painel/horarios", icon: Clock3, owner: true },
  { label: "Colaboradoras", href: "/painel/equipa", icon: Users, owner: true },
  { label: "Campanhas", href: "/painel/campanhas", icon: Megaphone, owner: true },
];

export default function BackofficeSidebar() {
  const { pathname } = useLocation();
  const { session } = useAuth();
  const { unread } = useBookingUpdates();

  return (
    <aside className="backoffice-sidebar">
      <div className="flex-1 flex flex-col gap-1">
        <span className="backoffice-sidebar-title">Painel de Gestão</span>
        {navItems.filter(item => !item.owner || session?.role === "OWNER").map((item) => {
          const isActive = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              to={item.href}
              className={`backoffice-sidebar-link${isActive ? " active" : ""}`}
            >
              <item.icon size={18} strokeWidth={1.5} />
              {item.label}
              {item.href === '/painel/reservas' && unread !== null && unread > 0 && <span className="booking-unread-badge" aria-label={`${unread} novas reservas`} title={`${unread} reservas novas desde a última consulta`}>{unread}</span>}
            </Link>
          );
        })}
      </div>

      <div className="mt-auto pt-4 border-t border-[#AF0447]/10">
        <Link to="/" className="backoffice-sidebar-link">
          <LogOut size={18} strokeWidth={1.5} />
          Voltar ao site
        </Link>
      </div>
    </aside>
  );
}
