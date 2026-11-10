import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Notice, Select } from '@/components/ui/field';
import {
  addStaff,
  addTreatment,
  cancelBooking,
  getAllTreatments,
  getAvailability,
  getMyBookings,
  getStaff,
  saveAvailability,
  setTreatmentActive,
  type Service,
  type StaffBooking,
  type StaffMember,
  type Window,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCatalog } from '@/lib/catalog';
import { dayLong, dayOfInstant, minutes, priceLabel, timeOf } from '@/lib/format';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

/** Corre um pedido autenticado; se a sessão expirou, sai e volta ao login. */
function useAuthed() {
  const { session, signOut } = useAuth();
  return useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      try {
        return await fn(session!.token);
      } catch (e) {
        if ((e as { status?: number }).status === 401) signOut();
        throw e;
      }
    },
    [session, signOut],
  );
}

export function BookingsTab() {
  const authed = useAuthed();
  const [items, setItems] = useState<StaffBooking[] | null>(null);
  const [error, setError] = useState('');
  const [toCancel, setToCancel] = useState<StaffBooking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(() => {
    authed((t) => getMyBookings(t))
      .then(setItems)
      .catch((e: Error) => setError(e.message));
  }, [authed]);

  useEffect(load, [load]);

  async function confirmCancel() {
    if (!toCancel) return;
    setCancelling(true);
    setError('');
    try {
      await authed((t) => cancelBooking(t, toCancel.id));
      toast.success('Marcação cancelada. Se existir email e envio configurado, o cliente será avisado.');
      setToCancel(null);
      load();
    } catch (e) {
      setError((e as Error).message);
      setToCancel(null);
    } finally {
      setCancelling(false);
    }
  }

  if (!items && !error) return <p>A carregar…</p>;

  const byDay = new Map<string, StaffBooking[]>();
  (items ?? []).forEach((b) => {
    const d = dayOfInstant(b.startsAt);
    byDay.set(d, [...(byDay.get(d) ?? []), b]);
  });

  return (
    <>
      {error && <Notice>{error}</Notice>}
      {items && items.length === 0 && <p>Não tem marcações a partir de hoje. Quando alguém reservar, aparece aqui.</p>}

      {[...byDay.entries()].map(([d, list]) => (
        <section key={d} className="mb-8">
          <h3 className="mb-2 font-serif text-2xl italic first-letter:uppercase">{dayLong(d)}</h3>
          <ul>
            {list.map((b) => (
              <li
                key={b.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-border py-3 md:grid-cols-[8.5rem_minmax(0,1fr)_auto]"
              >
                <span className="col-span-2 font-semibold tabular-nums md:col-span-1">
                  {timeOf(b.startsAt)}–{timeOf(b.endsAt)}
                </span>
                <span className="flex flex-col [overflow-wrap:anywhere]">
                  <strong className="font-medium">{b.treatmentName}</strong>
                  <span className="text-sm text-muted-foreground">
                    {b.customerName},{' '}
                    {b.customerEmail ? <a className="underline underline-offset-2 hover:text-gold-deep" href={`mailto:${b.customerEmail}`}>{b.customerEmail}</a> : null}
                    {b.customerPhone ? <> · <a className="underline underline-offset-2 hover:text-gold-deep" href={`tel:${b.customerPhone}`}>{b.customerPhone}</a></> : null}
                  </span>
                </span>
                <Button variant="quiet" size="sm" onClick={() => setToCancel(b)}>
                  Cancelar
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Dialog open={toCancel !== null} onOpenChange={(open) => !open && setToCancel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar esta marcação?</DialogTitle>
            <DialogDescription>
              {toCancel && (
                <>
                  {toCancel.customerName}, {toCancel.treatmentName}, {dayLong(dayOfInstant(toCancel.startsAt))} às{' '}
                  {timeOf(toCancel.startsAt)}. O horário volta a ficar livre. O aviso por email depende dos contactos e da configuração do serviço.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToCancel(null)}>
              Manter marcação
            </Button>
            <Button variant="destructive" onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? 'A cancelar…' : 'Cancelar marcação'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

type Slot = { start: string; end: string };

export function HoursTab() {
  const authed = useAuthed();
  const [week, setWeek] = useState<Slot[][] | null>(null); // índice 0..6 -> janelas do dia
  const [error, setError] = useState('');

  useEffect(() => {
    authed((t) => getAvailability(t))
      .then((windows) => {
        const w: Slot[][] = WEEKDAYS.map(() => []);
        windows.forEach((x) => w[x.dayOfWeek - 1].push({ start: x.start.slice(0, 5), end: x.end.slice(0, 5) }));
        setWeek(w);
      })
      .catch((e: Error) => setError(e.message));
  }, [authed]);

  const change = (day: number, fn: (list: Slot[]) => Slot[]) =>
    setWeek((prev) => prev && prev.map((list, i) => (i === day ? fn(list) : list)));

  async function save() {
    if (!week) return;
    setError('');
    const windows: Window[] = week.flatMap((list, i) => list.map((w) => ({ dayOfWeek: i + 1, start: w.start, end: w.end })));
    try {
      await authed((t) => saveAvailability(t, windows));
      toast.success('Horário guardado.');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!week && !error) return <p>A carregar…</p>;

  return (
    <>
      <p className="mb-6 max-w-[62ch] font-light text-muted-foreground">
        Estas são as horas em que atende. As marcações já feitas mantêm-se; só muda o que as clientes podem reservar
        daqui para a frente.
      </p>

      {week && (
        <div className="mb-6">
          {WEEKDAYS.map((label, day) => (
            <div key={label} className="grid gap-2 border-t border-border py-4 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4">
              <span className="font-semibold sm:pt-2.5">{label}</span>
              <div className="flex flex-col items-start gap-2">
                {week[day].length === 0 && <span className="text-muted-foreground sm:pt-2.5">Não atende</span>}
                {week[day].map((w, index) => (
                  <div key={index} className="flex flex-wrap items-center gap-2">
                    <Input
                      type="time"
                      className="w-auto min-w-[7.5rem]"
                      value={w.start}
                      aria-label={`${label}, início`}
                      onChange={(e) => change(day, (l) => l.map((x, j) => (j === index ? { ...x, start: e.target.value } : x)))}
                    />
                    <span aria-hidden="true">às</span>
                    <Input
                      type="time"
                      className="w-auto min-w-[7.5rem]"
                      value={w.end}
                      aria-label={`${label}, fim`}
                      onChange={(e) => change(day, (l) => l.map((x, j) => (j === index ? { ...x, end: e.target.value } : x)))}
                    />
                    <Button variant="quiet" size="sm" onClick={() => change(day, (l) => l.filter((_, j) => j !== index))}>
                      Remover
                    </Button>
                  </div>
                ))}
                <Button variant="link" size="sm" className="h-auto px-0" onClick={() => change(day, (l) => [...l, { start: '09:00', end: '13:00' }])}>
                  Adicionar horário
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <Notice>{error}</Notice>}
      <Button onClick={save} disabled={!week}>
        Guardar horário
      </Button>
    </>
  );
}

export function TeamTab() {
  const authed = useAuthed();
  const { categories, reload } = useCatalog();
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [treatments, setTreatments] = useState<Service[] | null>(null);
  const [error, setError] = useState('');

  const [sName, setSName] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sPass, setSPass] = useState('');

  const [tName, setTName] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tMinutes, setTMinutes] = useState('60');
  const [tPrice, setTPrice] = useState('');
  const [tStaff, setTStaff] = useState<number[]>([]);
  const [tCategory, setTCategory] = useState('');
  const [tImage, setTImage] = useState('');

  const load = useCallback(() => {
    Promise.all([authed((t) => getStaff(t)), authed((t) => getAllTreatments(t))])
      .then(([s, t]) => {
        setStaff(s);
        setTreatments(t);
        setTStaff((cur) => cur.length ? cur : (s[0] ? [s[0].id] : []));
      })
      .catch((e: Error) => setError(e.message));
  }, [authed]);

  useEffect(load, [load]);
  useEffect(() => setTCategory((cur) => cur || (categories[0] ? String(categories[0].id) : '')), [categories]);

  async function submitStaff(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await authed((t) => addStaff(t, { name: sName, email: sEmail, password: sPass }));
      toast.success('Colaboradora adicionada.');
      setSName('');
      setSEmail('');
      setSPass('');
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function submitTreatment(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await authed((t) =>
        addTreatment(t, {
          name: tName,
          description: tDesc,
          durationMinutes: Number(tMinutes),
          priceCents: Math.round(Number(tPrice.replace(',', '.') || '0') * 100),
          staffIds: tStaff,
          categoryId: Number(tCategory),
          imageUrl: tImage,
        }),
      );
      toast.success('Serviço adicionado.');
      setTName('');
      setTDesc('');
      setTPrice('');
      setTImage('');
      load();
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggle(t: Service) {
    setError('');
    try {
      await authed((tok) => setTreatmentActive(tok, t.id, !t.active));
      load();
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!staff && !error) return <p>A carregar…</p>;

  const categoryName = (id: number | null) => categories.find((c) => c.id === id)?.name ?? 'Sem categoria';

  return (
    <>
      {error && <Notice>{error}</Notice>}

      <h3 className="mb-3 font-serif text-2xl italic">Colaboradoras</h3>
      <ul className="mb-4">
        {(staff ?? []).map((s) => (
          <li key={s.id} className="border-t border-border py-2">
            <strong className="font-medium">{s.name}</strong>, {s.email}
            {s.role === 'OWNER' ? ' (dona)' : ''}
          </li>
        ))}
      </ul>
      <form onSubmit={submitStaff} className="mb-10 grid items-end gap-x-4 bg-card p-5 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Nome">
          <Input value={sName} onChange={(e) => setSName(e.target.value)} required />
        </Field>
        <Field label="Email">
          <Input type="email" value={sEmail} onChange={(e) => setSEmail(e.target.value)} required />
        </Field>
        <Field label="Palavra-passe inicial (mín. 8)">
          <Input type="password" minLength={8} value={sPass} onChange={(e) => setSPass(e.target.value)} required />
        </Field>
        <Button type="submit" variant="outline" className="mb-4">
          Adicionar colaboradora
        </Button>
      </form>

      <h3 className="mb-3 font-serif text-2xl italic">Serviços</h3>
      <ul className="mb-4">
        {(treatments ?? []).map((t) => (
          <li key={t.id} className={cn('flex items-center justify-between gap-4 border-t border-border py-2', !t.active && 'text-muted-foreground')}>
            <span>
              <strong className="font-medium">{t.name}</strong>, {categoryName(t.categoryId)}, {minutes(t.durationMinutes)},{' '}
              {priceLabel(t.priceCents)}, {t.staffIds.length} profissional(is) habilitada(s)
              {t.active ? '' : ' (desativado)'}
            </span>
            <Button variant="quiet" size="sm" onClick={() => toggle(t)}>
              {t.active ? 'Desativar' : 'Ativar'}
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={submitTreatment} className="grid items-end gap-x-4 bg-card p-5 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Nome do serviço">
          <Input value={tName} onChange={(e) => setTName(e.target.value)} required />
        </Field>
        <Field label="Categoria">
          <Select value={tCategory} onChange={(e) => setTCategory(e.target.value)} required>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <fieldset className="mb-4 border border-border p-3"><legend className="px-1 text-sm">Profissionais habilitadas</legend>
          {(staff ?? []).map(member => <label key={member.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={tStaff.includes(member.id)} onChange={e=>setTStaff(cur=>e.target.checked?[...cur,member.id]:cur.filter(id=>id!==member.id))}/>{member.name}</label>)}
          {tStaff.length===0 && <p className="text-xs text-red-700">Selecione pelo menos uma profissional.</p>}
        </fieldset>
        <Field label="Descrição curta" className="sm:col-span-2 lg:col-span-3">
          <Input value={tDesc} onChange={(e) => setTDesc(e.target.value)} />
        </Field>
        <Field label="Duração (minutos)">
          <Input type="number" min={15} max={480} step={5} value={tMinutes} onChange={(e) => setTMinutes(e.target.value)} required />
        </Field>
        <Field label="Preço (€), vazio = sob consulta">
          <Input inputMode="decimal" value={tPrice} onChange={(e) => setTPrice(e.target.value)} />
        </Field>
        <Field label="Foto (ex.: /images/servicos/reiki.jpg)">
          <Input value={tImage} onChange={(e) => setTImage(e.target.value)} />
        </Field>
        <Button type="submit" variant="outline" className="mb-4" disabled={tStaff.length===0}>
          Adicionar serviço
        </Button>
      </form>
    </>
  );
}

