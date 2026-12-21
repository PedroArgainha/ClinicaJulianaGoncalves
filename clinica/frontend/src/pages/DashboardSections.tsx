import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Notice } from '@/components/ui/field';
import {
  cancelBooking,
  getAvailability,
  getMyBookings,
  saveAvailability,
  type StaffBooking,
  type Window,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dayLong, dayOfInstant, timeOf } from '@/lib/format';

const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

/** Corre um pedido autenticado; se a sessão expirou, sai e volta ao login. */
function useAuthed() {
  const { session, endExpiredSession } = useAuth();
  return useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      try {
        return await fn(session!.token);
      } catch (e) {
        if ((e as { status?: number }).status === 401) endExpiredSession();
        throw e;
      }
    },
    [session, endExpiredSession],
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

