import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import ClinicHours from '@/pages/ClinicHours';
import OverviewPanel from '@/pages/OverviewPanel';
import AgendaPanel from '@/pages/AgendaPanel';
import ReservationsPanel from '@/pages/ReservationsPanel';

export function OwnerOnly({ children }: { children: ReactNode }) {
  const {session} = useAuth();
  return session?.role === 'OWNER' ? <>{children}</> : <Navigate to="/painel" replace />;
}
function Title({title, description}: {title:string; description?:string}) {
  return <header className="mb-9 border-b border-border pb-6"><p className="mb-3 text-xs font-medium tracking-[0.25em] text-gold-deep">ÁREA RESERVADA</p><h2 className="font-serif text-3xl italic md:text-4xl">{title}</h2>{description && <p className="mt-3 max-w-3xl font-light text-muted-foreground">{description}</p>}</header>;
}
export function Overview() {return <OverviewPanel/>;}
export function Agenda() {return <AgendaPanel/>;}
export function Reservations() {return <ReservationsPanel/>;}
export function Hours() {return <OwnerOnly><ClinicHours/></OwnerOnly>}
export function FeaturePending({ title, text }: {title:string; text:string}) {return <><Title title={title} description={text}/><div className="border border-gold/40 bg-card p-8"><h3 className="font-serif text-2xl italic">Em preparação</h3><p className="mt-3 max-w-2xl leading-7 text-muted-foreground">Esta área já tem navegação própria, mas não permite guardar alterações até existir o modelo e os endpoints seguros no backend. Não vamos simular um guardado bem-sucedido.</p></div></>}
