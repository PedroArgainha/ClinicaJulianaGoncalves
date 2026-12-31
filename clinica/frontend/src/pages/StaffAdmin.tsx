import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Clock3, Mail, Pencil, Plus, LogOut, RotateCcw, User, UserX } from 'lucide-react';
import { toast } from 'sonner';
import BackofficeTable, { type Column } from '@/components/backoffice/BackofficeTable';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/backoffice/ui/dialog';
import { Button } from '@/components/backoffice/ui/button';
import { addStaff, getStaff, getWeeklyHours, saveWeeklyHours, updateStaff, resendInvitation, revokeStaffSessions, revokeAllSessions, type StaffMember, type Window } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCatalog } from '@/lib/catalog';

const columns: Column[] = [{key:'name',label:'Nome'}, {key:'email',label:'Email'}, {key:'access',label:'Acesso'}];
const input = 'w-full border border-neutral-200 bg-white py-2.5 pl-10 pr-3 text-sm text-[#302820] focus:border-[#93714B] focus:outline-none focus:ring-1 focus:ring-[#93714B]';
const primary = 'bg-[#93714B] text-white hover:bg-[#795A37]';

const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const timeInput = 'w-28 border border-neutral-200 bg-white px-2 py-1.5 text-sm text-[#302820] focus:border-[#93714B] focus:outline-none';

function WeeklyHours({ windows, onChange }: { windows: Window[]; onChange: (value: Window[]) => void }) {
  return <div className="divide-y divide-[#E6D9CA]">{DAYS.map((name, index) => {
    const day = index + 1;
    const own = windows.filter(w => w.dayOfWeek === day);
    return <div key={day} className="flex flex-wrap items-start gap-3 py-3 text-sm text-[#302820]">
      <label className="flex w-28 items-center gap-2 py-1.5"><input type="checkbox" className="accent-[#93714B]" checked={own.length > 0}
        onChange={e => onChange(e.target.checked ? [...windows, { dayOfWeek: day, start: day >= 6 ? '09:00' : '10:00', end: day === 6 ? '18:00' : day === 7 ? '16:00' : '20:00' }] : windows.filter(w => w.dayOfWeek !== day))}/>{name}</label>
      {own.length === 0 ? <span className="py-1.5 text-[#88776A]">Não trabalha</span> : <div className="space-y-2">
        {own.map((w, i) => <div key={i} className="flex items-center gap-2">
          <input type="time" required className={timeInput} aria-label={`${name}, início`} value={w.start.slice(0, 5)} onChange={e => onChange(windows.map(x => x === w ? { ...x, start: e.target.value } : x))}/>
          <span>às</span>
          <input type="time" required className={timeInput} aria-label={`${name}, fim`} value={w.end.slice(0, 5)} onChange={e => onChange(windows.map(x => x === w ? { ...x, end: e.target.value } : x))}/>
          {own.length > 1 && <button type="button" className="text-xs text-[#795A37] underline" onClick={() => onChange(windows.filter(x => x !== w))}>Remover</button>}
        </div>)}
        <button type="button" className="text-xs text-[#795A37] underline" onClick={() => onChange([...windows, { dayOfWeek: day, start: '', end: '' }])}>Adicionar intervalo</button>
      </div>}
    </div>;
  })}</div>;
}

export default function StaffAdmin() {
  const {session, signOut, endExpiredSession} = useAuth();
  const {reload: reloadCatalog} = useCatalog();
  const token = session?.token ?? '';
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<{member?: StaffMember}|null>(null);
  const [hours, setHours] = useState<{member: StaffMember; windows: Window[]}|null>(null);
  const [target, setTarget] = useState<StaffMember|null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const report = useCallback((cause: unknown) => {
    if ((cause as {status?:number}).status === 401) endExpiredSession();
    return (cause as Error).message;
  }, [endExpiredSession]);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMembers((await getStaff(token)).filter(member => member.role === 'STAFF'));
      setError('');
    } catch (cause) { setError(report(cause)); }
    finally { setLoading(false); }
  }, [token, report]);
  useEffect(() => { void load(); }, [load]);
  const rows = useMemo(() => members.map(member => ({...member, access:member.invitationPending?'Convite pendente':member.active?'Ativo':'Removido'})), [members]);
  function openForm(member?: StaffMember) {
    setName(member?.name ?? ''); setEmail(member?.email ?? ''); setFormError(''); setForm({member});
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setFormError('');
    try {
      if (form?.member) await updateStaff(token, form.member.id, {name:name.trim(), email:email.trim()});
      else await addStaff(token, {name:name.trim(), email:email.trim()});
      toast.success(form?.member ? 'Conta atualizada.' : 'Convite enviado à colaboradora.');
      setForm(null); await load();
    } catch (cause) { setFormError(report(cause)); }
    finally { setBusy(false); }
  }
  async function openHours(member: StaffMember) {
    setBusy(true); setFormError('');
    try { setHours({member, windows: await getWeeklyHours(member.id)}); }
    catch (cause) { toast.error(report(cause)); }
    finally { setBusy(false); }
  }
  async function saveHours(event: FormEvent) {
    event.preventDefault();
    if (!hours) return;
    setBusy(true); setFormError('');
    try { await saveWeeklyHours(hours.member.id, hours.windows); toast.success('Horário guardado.'); setHours(null); }
    catch (cause) { setFormError(report(cause)); }
    finally { setBusy(false); }
  }
  async function accessAction(action:()=>Promise<void>,message:string){
    setBusy(true);try{await action();toast.success(message);await load();}catch(e){toast.error(report(e));}finally{setBusy(false);}
  }
  async function endAllSessions(){
    setBusy(true);
    try{await revokeAllSessions();signOut(false);}
    catch(cause){toast.error(report(cause));}
    finally{setBusy(false);}
  }
  async function changeAccess() {
    if (!target) return;
    setBusy(true); setFormError('');
    try {
      await updateStaff(token, target.id, {active:target.invitationPending?false:!target.active});
      toast.success(target.active||target.invitationPending ? 'Acesso removido.' : 'Acesso reativado.');
      setTarget(null); await load(); reloadCatalog();
    } catch (cause) { setFormError(report(cause)); }
    finally { setBusy(false); }
  }

  return <div className="clinic-staff-admin">
    {error && <p role="alert" className="mb-4 text-sm text-[#795A37]">{error} <button className="underline" onClick={() => void load()}>Tentar novamente</button></p>}
    <BackofficeTable title="Colaboradoras" type="outros" columns={columns} data={rows} showFilters={false} searchPlaceholder="Pesquisar colaboradoras..."
      toolbarActions={<><button type="button" className="backoffice-btn" disabled={busy} onClick={()=>void endAllSessions()}><LogOut size={14}/>Terminar em todos os dispositivos</button><button type="button" className="backoffice-btn" disabled={busy} onClick={() => openForm()}><Plus size={14}/> Convidar colaboradora</button></>}
      renderActions={row => {
        const member = members.find(item => item.id === row.id)!;
        return <>
          <button type="button" disabled={busy} className="backoffice-action-btn" title="Editar conta" aria-label={`Editar conta de ${member.name}`} onClick={() => openForm(member)}><Pencil size={16}/></button>
          <button type="button" disabled={busy} className="backoffice-action-btn" title="Horário semanal" aria-label={`Horário semanal de ${member.name}`} onClick={() => void openHours(member)}><Clock3 size={16}/></button>
          <button type="button" disabled={busy} className="backoffice-action-btn" title={member.active||member.invitationPending?'Remover acesso':'Reativar acesso'} aria-label={`${member.active||member.invitationPending?'Remover':'Reativar'} acesso de ${member.name}`} onClick={() => {setFormError('');setTarget(member);}}>{member.active||member.invitationPending?<UserX size={16}/>:<RotateCcw size={16}/>}</button>
          {member.invitationPending&&<button type="button" disabled={busy} className="backoffice-action-btn" title="Reenviar convite" aria-label={`Reenviar convite a ${member.name}`} onClick={()=>void accessAction(()=>resendInvitation(member.id),'Convite reenviado.')}><Mail size={16}/></button>}
          {!member.invitationPending&&<button type="button" disabled={busy} className="backoffice-action-btn" title="Terminar sessões" aria-label={`Terminar sessões de ${member.name}`} onClick={()=>void accessAction(()=>revokeStaffSessions(member.id),'Sessões e dispositivos de confiança revogados.')}><RotateCcw size={16}/></button>}
        </>;
      }}/>
    {loading && <p role="status" className="mt-3 text-sm text-[#88776A]">A carregar colaboradoras…</p>}
    <Dialog open={form !== null} onOpenChange={open => {if (!open && !busy) setForm(null);}}>
      <DialogContent className="bg-white max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{form?.member?'Editar conta':'Convidar colaboradora'}</DialogTitle><DialogDescription>{form?.member?'Atualize os dados da colaboradora.':'Envie um convite para aceder ao backoffice.'}</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={save}>
          <label className="block space-y-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Nome<div className="relative"><User className="absolute left-3 top-3 text-neutral-400" size={18}/><input className={input} value={name} maxLength={120} onChange={e => setName(e.target.value)} required/></div></label>
          <label className="block space-y-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Email<div className="relative"><Mail className="absolute left-3 top-3 text-neutral-400" size={18}/><input className={input} type="email" value={email} maxLength={255} autoComplete="off" onChange={e => setEmail(e.target.value)} required/></div></label>
          <p className="text-xs text-[#88776A]">{form?.member?'Alterar o email termina os acessos atuais e envia um convite para confirmar o novo endereço. A própria colaboradora define a sua palavra-passe.':'A colaboradora recebe um convite por email para definir a sua palavra-passe. O convite é válido durante 24 horas.'}</p>
          {formError && <p role="alert" className="text-sm text-[#795A37]">{formError}</p>}
          <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => setForm(null)}>Cancelar</Button><Button type="submit" className={primary} disabled={busy}>{busy?'A guardar…':'Guardar'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={hours !== null} onOpenChange={open => {if (!open && !busy) setHours(null);}}>
      <DialogContent className="bg-white max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Horário semanal</DialogTitle><DialogDescription>{hours?.member.name}. Só conta nos dias e horas em que a clínica está aberta.</DialogDescription></DialogHeader>
        <form onSubmit={saveHours} className="space-y-4">
          {hours && <WeeklyHours windows={hours.windows} onChange={windows => setHours({...hours, windows})}/>}
          {formError && <p role="alert" className="text-sm text-[#795A37]">{formError}</p>}
          <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => setHours(null)}>Cancelar</Button><Button type="submit" className={primary} disabled={busy}>{busy?'A guardar…':'Guardar'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={target !== null} onOpenChange={open => {if (!open && !busy) setTarget(null);}}>
      <DialogContent className="bg-white">
        <DialogHeader><DialogTitle>{target?.invitationPending?'Cancelar convite?':target?.active?'Remover acesso?':'Reativar acesso?'}</DialogTitle><DialogDescription>{target?.invitationPending?'O convite será cancelado e deixará de poder ser utilizado.':target?.active?`A conta de ${target.name} deixa de poder entrar e as sessões abertas são terminadas. O histórico e as reservas mantêm-se. As suas habilitações deixam de disponibilizar vagas.`:`A conta de ${target?.name} volta a poder entrar e a disponibilizar vagas nos serviços associados.`}</DialogDescription></DialogHeader>
        {formError && <p role="alert" className="text-sm text-[#795A37]">{formError}</p>}
        <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setTarget(null)}>Cancelar</Button><Button className={primary} disabled={busy} onClick={changeAccess}>{busy?'A guardar…':target?.invitationPending?'Cancelar convite':target?.active?'Remover acesso':'Reativar acesso'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
