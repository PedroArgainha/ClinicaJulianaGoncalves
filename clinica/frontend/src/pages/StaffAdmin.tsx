import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { KeyRound, Mail, Pencil, Plus, RotateCcw, User, UserX } from 'lucide-react';
import { toast } from 'sonner';
import BackofficeTable, { type Column } from '@/components/backoffice/BackofficeTable';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/backoffice/ui/dialog';
import { Button } from '@/components/backoffice/ui/button';
import { addStaff, getStaff, updateStaff, type StaffMember } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCatalog } from '@/lib/catalog';

const columns: Column[] = [{key:'name',label:'Nome'}, {key:'email',label:'Email'}, {key:'access',label:'Acesso'}];
const input = 'w-full border border-neutral-200 bg-white py-2.5 pl-10 pr-3 text-sm text-[#302820] focus:border-[#93714B] focus:outline-none focus:ring-1 focus:ring-[#93714B]';
const primary = 'bg-[#93714B] text-white hover:bg-[#795A37]';

export default function StaffAdmin() {
  const {session, signOut} = useAuth();
  const {reload: reloadCatalog} = useCatalog();
  const token = session?.token ?? '';
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<{member?: StaffMember}|null>(null);
  const [target, setTarget] = useState<StaffMember|null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const report = useCallback((cause: unknown) => {
    if ((cause as {status?:number}).status === 401) signOut();
    return (cause as Error).message;
  }, [signOut]);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMembers((await getStaff(token)).filter(member => member.role === 'STAFF'));
      setError('');
    } catch (cause) { setError(report(cause)); }
    finally { setLoading(false); }
  }, [token, report]);
  useEffect(() => { void load(); }, [load]);
  const rows = useMemo(() => members.map(member => ({...member, access:member.active?'Ativo':'Removido'})), [members]);
  function openForm(member?: StaffMember) {
    setName(member?.name ?? ''); setEmail(member?.email ?? ''); setPassword(''); setFormError(''); setForm({member});
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setFormError('');
    try {
      if (form?.member) await updateStaff(token, form.member.id, {name:name.trim(), email:email.trim(), ...(password ? {password} : {})});
      else await addStaff(token, {name:name.trim(), email:email.trim(), password});
      toast.success(form?.member ? 'Conta atualizada.' : 'Colaboradora criada.');
      setForm(null); await load();
    } catch (cause) { setFormError(report(cause)); }
    finally { setBusy(false); }
  }
  async function changeAccess() {
    if (!target) return;
    setBusy(true); setFormError('');
    try {
      await updateStaff(token, target.id, {active:!target.active});
      toast.success(target.active ? 'Acesso removido.' : 'Acesso reativado.');
      setTarget(null); await load(); reloadCatalog();
    } catch (cause) { setFormError(report(cause)); }
    finally { setBusy(false); }
  }

  return <div className="clinic-staff-admin">
    {error && <p role="alert" className="mb-4 text-sm text-[#795A37]">{error} <button className="underline" onClick={() => void load()}>Tentar novamente</button></p>}
    <BackofficeTable title="Colaboradoras" type="outros" columns={columns} data={rows} showFilters={false} searchPlaceholder="Pesquisar colaboradoras..."
      toolbarActions={<button type="button" className="backoffice-btn" onClick={() => openForm()}><Plus size={14}/> Adicionar colaboradora</button>}
      renderActions={row => {
        const member = members.find(item => item.id === row.id)!;
        return <>
          <button type="button" className="backoffice-action-btn" title="Editar conta" aria-label={`Editar conta de ${member.name}`} onClick={() => openForm(member)}><Pencil size={16}/></button>
          <button type="button" className="backoffice-action-btn" title={member.active?'Remover acesso':'Reativar acesso'} aria-label={`${member.active?'Remover':'Reativar'} acesso de ${member.name}`} onClick={() => {setFormError('');setTarget(member);}}>{member.active?<UserX size={16}/>:<RotateCcw size={16}/>}</button>
        </>;
      }}/>
    {loading && <p role="status" className="mt-3 text-sm text-[#88776A]">A carregar colaboradoras…</p>}
    <Dialog open={form !== null} onOpenChange={open => {if (!open && !busy) setForm(null);}}>
      <DialogContent className="bg-white max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{form?.member?'Editar conta':'Adicionar colaboradora'}</DialogTitle><DialogDescription>{form?.member?'Atualize o nome, o email ou a palavra-passe de acesso.':'Crie uma conta de acesso para uma colaboradora.'}</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={save}>
          <label className="block space-y-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Nome<div className="relative"><User className="absolute left-3 top-3 text-neutral-400" size={18}/><input className={input} value={name} maxLength={120} onChange={e => setName(e.target.value)} required/></div></label>
          <label className="block space-y-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">Email<div className="relative"><Mail className="absolute left-3 top-3 text-neutral-400" size={18}/><input className={input} type="email" value={email} maxLength={255} autoComplete="off" onChange={e => setEmail(e.target.value)} required/></div></label>
          <label className="block space-y-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">{form?.member?'Nova palavra-passe (opcional)':'Palavra-passe inicial'}<div className="relative"><KeyRound className="absolute left-3 top-3 text-neutral-400" size={18}/><input className={input} type="password" value={password} minLength={8} maxLength={72} autoComplete="new-password" onChange={e => setPassword(e.target.value)} required={!form?.member}/></div></label>
          {form?.member && <p className="text-xs text-[#88776A]">Deixe a palavra-passe vazia para manter a atual. Alterar o email ou a palavra-passe termina as sessões abertas.</p>}
          {formError && <p role="alert" className="text-sm text-[#795A37]">{formError}</p>}
          <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => setForm(null)}>Cancelar</Button><Button type="submit" className={primary} disabled={busy}>{busy?'A guardar…':'Guardar'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={target !== null} onOpenChange={open => {if (!open && !busy) setTarget(null);}}>
      <DialogContent className="bg-white">
        <DialogHeader><DialogTitle>{target?.active?'Remover acesso?':'Reativar acesso?'}</DialogTitle><DialogDescription>{target?.active?`A conta de ${target.name} deixa de poder entrar e as sessões abertas são terminadas. O histórico e as reservas mantêm-se. As suas habilitações deixam de disponibilizar vagas.`:`A conta de ${target?.name} volta a poder entrar e a disponibilizar vagas nos serviços associados.`}</DialogDescription></DialogHeader>
        {formError && <p role="alert" className="text-sm text-[#795A37]">{formError}</p>}
        <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setTarget(null)}>Cancelar</Button><Button className={primary} disabled={busy} onClick={changeAccess}>{busy?'A guardar…':target?.active?'Remover acesso':'Reativar acesso'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
