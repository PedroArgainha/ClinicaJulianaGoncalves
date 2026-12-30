"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Link, useLocation } from "react-router-dom";
import {useBackofficeHeader} from "@/lib/backoffice-header";
import { useBookingUpdates } from "@/lib/booking-updates";
import { mobileBackofficePaths } from "@/hooks/useMobileBackoffice";
import { useAuth } from "@/lib/auth";
import {
  LayoutDashboard, CalendarDays, ClipboardList, Clock3, Scissors, Users, Megaphone, Power, House, Menu,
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
  const { session,signOut } = useAuth();
  const { unread } = useBookingUpdates();
  const [open,setOpen]=useState(false);
  const [logoutOpen,setLogoutOpen]=useState(false);
  const [keepTrustedDevice,setKeepTrustedDevice]=useState(false);
  const headerRef=useRef<HTMLDivElement>(null);
  const {setTarget}=useBackofficeHeader();
  useEffect(()=>{
    const header=headerRef.current;
    if(!header)return;
    header.dataset.hidden='false';
    if(open)return;
    const media=window.matchMedia('(max-width:1023px)');
    let previous=window.scrollY,movement=0,hidden=false;
    const scroll=()=>{
      if(!media.matches)return;
      const position=Math.max(0,window.scrollY),delta=position-previous;
      previous=position;
      if(Math.sign(delta)!==Math.sign(movement))movement=0;
      movement+=delta;
      const next=position<=4?false:movement>12?true:movement < -12?false:hidden;
      if(next!==hidden){hidden=next;movement=0;header.dataset.hidden=String(next);}
    };
    // Só o scroll da página controla o header; grelhas e modais são independentes.
    window.addEventListener('scroll',scroll,{passive:true});
    return()=>window.removeEventListener('scroll',scroll);
  },[pathname,open]);
  useEffect(()=>setOpen(false),[pathname]);
  useEffect(()=>{
    const media=window.matchMedia('(min-width: 1024px)');
    const update=()=>{if(media.matches)setOpen(false);};
    media.addEventListener('change',update);
    return()=>media.removeEventListener('change',update);
  },[]);


  const navigation=(mobile=false)=><>

      <div className="flex-1 flex flex-col gap-1">
        <span className="backoffice-sidebar-title">Painel de Gestão</span>
        {navItems.filter(item => (!item.owner || session?.role === "OWNER") && (!mobile || mobileBackofficePaths.includes(item.href))).map((item) => {
          const isActive = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              to={item.href}
              onClick={()=>setOpen(false)}
              aria-current={isActive?'page':undefined}
              className={`backoffice-sidebar-link${isActive ? " active" : ""}`}
            >
              <item.icon size={18} strokeWidth={1.5} />
              {item.label}
              {item.href === '/painel/reservas' && unread !== null && unread > 0 && <span className="booking-unread-badge" aria-label={`${unread} novas reservas`} title={`${unread} reservas novas desde a última consulta`}>{unread}</span>}
            </Link>
          );
        })}
      </div>

      <div className="mt-auto pt-4 border-t border-[#93714B]/20">
        <Link to="/" className="backoffice-sidebar-link" onClick={()=>setOpen(false)}>
          <House size={18} strokeWidth={1.5} />
          Voltar ao site
        </Link>
        <button type="button" className="backoffice-sidebar-link backoffice-sign-out" onClick={()=>{setOpen(false);setKeepTrustedDevice(false);setLogoutOpen(true);}}><Power size={18} strokeWidth={1.8}/>Terminar sessão</button>
      </div>
  </>;
  return <>
    <aside className="backoffice-sidebar backoffice-desktop-sidebar">{navigation()}</aside>
    <div ref={headerRef} className="backoffice-mobile-header">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild><button type="button" className="backoffice-menu-trigger" aria-label="Abrir menu do backoffice" aria-expanded={open}><Menu size={20}/>Menu</button></DialogTrigger>
        <DialogContent placement="left" className="backoffice-mobile-drawer bg-white">
          <DialogHeader className="sr-only"><DialogTitle>Menu do backoffice</DialogTitle><DialogDescription>Navegação entre as páginas do backoffice.</DialogDescription></DialogHeader>
          <nav className="backoffice-drawer-links" aria-label="Menu do backoffice">{navigation(true)}</nav>
        </DialogContent>
      </Dialog>
      <div ref={setTarget} className="backoffice-mobile-actions"/>
    </div>
    <Dialog open={logoutOpen} onOpenChange={setLogoutOpen}>
      <DialogContent className="bg-white border-[#E6D9CA] font-sans">
        <DialogHeader><DialogTitle>Terminar sessão?</DialogTitle><DialogDescription>Pretende terminar a sessão neste dispositivo?</DialogDescription></DialogHeader>
        <label className="flex items-start gap-2 text-sm text-neutral-600">
          <input type="checkbox" className="mt-1" checked={keepTrustedDevice} onChange={event=>setKeepTrustedDevice(event.target.checked)}/>
          Manter a confiança já concedida a este dispositivo
        </label>
        <DialogFooter>
          <button type="button" className="clinic-btn" onClick={()=>setLogoutOpen(false)}>Cancelar</button>
          <button type="button" className="clinic-btn clinic-btn-primary" onClick={()=>{setLogoutOpen(false);signOut(keepTrustedDevice);}}><Power size={16}/>Terminar sessão</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
