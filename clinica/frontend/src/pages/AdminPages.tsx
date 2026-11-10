import { Link, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import { BookingsTab, HoursTab, TeamTab } from '@/pages/DashboardSections';

export function OwnerOnly({ children }: { children: ReactNode }) {
  const {session} = useAuth();
  return session?.role === 'OWNER' ? <>{children}</> : <Navigate to="/painel" replace />;
}
function Title({title, description}: {title:string; description?:string}) {
  return <header className="mb-9 border-b border-border pb-6"><p className="mb-3 text-xs font-medium tracking-[0.25em] text-gold-deep">ÁREA RESERVADA</p><h2 className="font-serif text-3xl italic md:text-4xl">{title}</h2>{description && <p className="mt-3 max-w-3xl font-light text-muted-foreground">{description}</p>}</header>;
}
export function Overview() { return <><Title title="Visão geral" description="Acompanhe a operação do Centro Clínico Juliana Gonçalves."/>
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {[{title:'Agenda geral',text:'Consulte as próximas marcações.',to:'/painel/agenda'},{title:'Horários',text:'Defina os períodos de atendimento.',to:'/painel/horarios'},{title:'Serviços',text:'Gira o catálogo e a equipa.',to:'/painel/servicos'}].map(x=><Link key={x.to} to={x.to} className="border border-border bg-card p-6 transition-colors hover:border-gold"><h3 className="font-serif text-xl italic">{x.title} →</h3><p className="mt-3 text-sm text-muted-foreground">{x.text}</p></Link>)}
  </div><p className="mt-8 border-l-4 border-gold bg-card p-5 text-sm leading-7">Os indicadores estatísticos e a agenda verdadeiramente global só ficarão disponíveis após a migração do motor de reservas. Não são apresentados números fictícios.</p></>;
}
export function Agenda() {return <><Title title="Agenda geral" description="Vista operacional provisória. A API atual ainda devolve marcações associadas à conta autenticada; a agenda global requer atualização no Spring Boot."/><BookingsTab/></>}
export function Reservations() {return <><Title title="Marcações" description="Consultar e cancelar marcações disponíveis à conta atual. A gestão global e a edição aguardam a nova API."/><BookingsTab/></>}
export function Hours() {return <><Title title="Horários" description="Configure as horas de atendimento associadas à sua conta."/><HoursTab/></>}
export function ServicesAdmin() {return <><Title title="Equipa e serviços" description="Gestão atual de colaboradoras e tratamentos. A associação N:N ainda depende da migração do backend."/><TeamTab/></>}
export function FeaturePending({ title, text }: {title:string; text:string}) {return <><Title title={title} description={text}/><div className="border border-gold/40 bg-card p-8"><h3 className="font-serif text-2xl italic">Em preparação</h3><p className="mt-3 max-w-2xl leading-7 text-muted-foreground">Esta área já tem navegação própria, mas não permite guardar alterações até existir o modelo e os endpoints seguros no backend. Não vamos simular um guardado bem-sucedido.</p></div></>}
