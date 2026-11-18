import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Field, Input, Notice } from '@/components/ui/field';
import { ApiError, createBooking, getBookingQuote, getDays, getSlots, type BookingConfirmation, type BookingQuote, type Day, type Slot } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { dayShort, minutes, parseDay, priceLabel, timeOf, todayISO, whenLong } from '@/lib/format';
import { campaignMoney, discountLabel } from '@/lib/promotion';
import { cn } from '@/lib/utils';

function StepTitle({ n, idle, children }: { n: number; idle?: boolean; children: React.ReactNode }) {
  return (
    <h2 className={cn('mb-4 flex items-baseline gap-3 font-serif text-2xl italic', idle && 'text-muted-foreground')}>
      <span className={cn('font-sans text-sm font-semibold not-italic', idle ? 'text-muted-foreground' : 'text-gold-deep')}>
        {n}
      </span>
      {children}
    </h2>
  );
}

function DayCell({ day, selected, onSelect }: { day: Day; selected: boolean; onSelect: (date: string) => void }) {
  const d = parseDay(day.date);
  const weekday = new Intl.DateTimeFormat('pt-PT', { weekday: 'short' }).format(d);
  const month = new Intl.DateTimeFormat('pt-PT', { month: 'short' }).format(d);
  const none = day.free === 0;
  return (
    <button
      type="button"
      disabled={none}
      aria-pressed={selected}
      aria-label={none ? `${dayShort(day.date)}, sem vagas` : `${dayShort(day.date)}, ${day.free} vagas`}
      onClick={() => onSelect(day.date)}
      className={cn(
        'flex cursor-pointer flex-col items-center border px-1 py-2 leading-tight transition-colors',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-primary bg-card hover:bg-gold',
        none && 'cursor-not-allowed border-border bg-transparent text-muted-foreground/60 hover:bg-transparent',
      )}
    >
      <span className="text-xs">{weekday}</span>
      <span className="font-serif text-2xl">{d.getDate()}</span>
      <span className="text-xs">{month}</span>
    </button>
  );
}

export default function Book() {
  const { categories, services, loading, error: catalogError } = useCatalog();
  const [params, setParams] = useSearchParams();

  const [days, setDays] = useState<Day[] | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<BookingConfirmation | null>(null);

  const [slot, setSlot] = useState<Slot | null>(null);
  const [changing, setChanging] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [reminder, setReminder] = useState(false);

  const serviceId = Number(params.get('servico')) || null;
  const date = params.get('data');
  const campaignOfferId = Number(params.get('oferta')) || null;
  const [quote, setQuote] = useState<BookingQuote|null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [quoteRevision, setQuoteRevision] = useState(0);
  const service = services.find((s) => s.id === serviceId) ?? null;

  const loadDays = useCallback(async (id: number) => {
    setDays(null);
    try {
      setDays(await getDays(id, todayISO(), 21));
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  const loadSlots = useCallback(async (id: number, d: string) => {
    setSlots(null);
    try {
      setSlots(await getSlots(id, d));
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    setSlot(null);
    setSlots(null);
    setLoadError('');
    if (serviceId) void loadDays(serviceId);
    else setDays(null);
  }, [serviceId, loadDays]);

  useEffect(() => {
    setSlot(null);
    if (serviceId && date) void loadSlots(serviceId, date);
    else setSlots(null);
  }, [serviceId, date, loadSlots]);

  useEffect(() => {
    let active=true;setQuote(null);setQuoteError('');
    if(!serviceId) {setQuoteLoading(false);return;}
    setQuoteLoading(true);
    getBookingQuote(serviceId,campaignOfferId,date).then(value=>{if(active)setQuote(value);})
      .catch(cause=>{if(active)setQuoteError((cause as Error).message);})
      .finally(()=>{if(active)setQuoteLoading(false);});
    return()=>{active=false;};
  },[serviceId,campaignOfferId,date,quoteRevision]);

  function pickService(id: number) {
    setSubmitError('');
    setChanging(false);
    setParams({ servico: String(id) }, { replace: true });
  }

  function pickDay(d: string) {
    setSubmitError('');
    setParams({ servico: String(serviceId), data: d, ...(campaignOfferId?{oferta:String(campaignOfferId)}:{}) }, { replace: true });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!serviceId || !slot || !quote || quoteError || quoteLoading) return;
    setSubmitError('');
    setSending(true);
    try {
      setDone(
        await createBooking({
          treatmentId: serviceId,
          startsAt: slot.startsAt,
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          reminderRequested: reminder,
          ...(campaignOfferId?{campaignOfferId}:{}),
          expectedPriceCents: quote.priceCents,
        }),
      );
    } catch (err) {
      setSubmitError((err as Error).message);
      if (err instanceof ApiError && err.status === 409) {
        // alguém foi mais rápido: atualizar o que está livre
        setSlot(null);
        setQuoteRevision(value=>value+1);
        void loadDays(serviceId);
        if (date) void loadSlots(serviceId, date);
      }
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-14 md:py-20">
        <h1 className="mb-6 text-3xl font-semibold uppercase tracking-wide md:text-4xl">Marcação confirmada</h1>
        <div className="mb-6 border-l-4 border-gold bg-card px-6 py-5">
          <p className="font-serif text-2xl italic">{done.treatmentName}</p>
          <p className="mt-2 font-semibold">{whenLong(done.startsAt)}</p>
          {done.priceCents!=null&&<p className="mt-3 text-sm">Valor acordado: <strong>{done.campaignTitle?campaignMoney(done.priceCents):priceLabel(done.priceCents)}</strong>{done.campaignTitle&&<span className="block mt-1">{done.campaignTitle} · −{discountLabel(done.discountPercentage??0)}%</span>}</p>}
        </div>
        <p className="mb-6">
          {done.customerEmail
            ? <>A reserva foi registada. Se o envio de email estiver configurado, receberá a confirmação em <strong>{done.customerEmail}</strong>.</>
            : <>A reserva foi registada com o contacto <strong>{done.customerPhone}</strong>. O envio por SMS ainda não está configurado; contacte a clínica para qualquer alteração.</>}
        </p>
        <Button asChild variant="outline">
          <Link to="/">Voltar ao início</Link>
        </Button>
      </div>
    );
  }

  const error = loadError || catalogError;
  const visibleDays = days?.filter(day => !campaignOfferId || !quote || (
    (!quote.promotionStartsOn || day.date>=quote.promotionStartsOn) && (!quote.promotionEndsOn || day.date<=quote.promotionEndsOn)
  ));
  // Serviços agrupados pela categoria, pela ordem das categorias; os sem categoria ficam no fim.
  const groups = [
    ...categories.map((c) => ({ key: String(c.id), title: c.name, items: services.filter((s) => s.categoryId === c.id) })),
    {
      key: 'outros',
      title: 'Outros serviços',
      items: services.filter((s) => s.categoryId === null || !categories.some((c) => c.id === s.categoryId)),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="mx-auto max-w-3xl px-6 py-14 md:py-20">
      <div className="mb-10 text-center">
        <p className="mb-2 text-lg font-light">SERVIÇO</p>
        <h1 className="text-3xl font-semibold uppercase tracking-wide md:text-4xl">Marcação</h1>
        <div className="mx-auto mt-5 h-0.5 w-12 bg-gold" aria-hidden="true" />
      </div>

      {error && <Notice>{error}</Notice>}
      {quoteError&&<Notice>{quoteError}{campaignOfferId&&<button type="button" className="mt-2 block underline" onClick={()=>setParams({servico:String(serviceId)},{replace:true})}>Reservar ao preço habitual</button>}</Notice>}
      {campaignOfferId&&quote&&<p className="mb-6 border border-[#E6D9CA] bg-[#F5EFE6] p-4 text-sm text-[#795A37]">{quote.campaignTitle} · desconto de {discountLabel(quote.discountPercentage)}%. O tratamento tem de ocorrer entre {quote.promotionStartsOn?.split('-').reverse().join('/')} e {quote.promotionEndsOn?.split('-').reverse().join('/')}.</p>}

      <div className="grid gap-12">
        <section aria-labelledby="passo-servico">
          <StepTitle n={1}>
            <span id="passo-servico">Serviço</span>
          </StepTitle>
          {loading && !error && <p>A carregar serviços…</p>}
          {service && !changing ? (
            <div className="flex items-center justify-between gap-4 border border-primary bg-primary px-4 py-3 text-primary-foreground">
              <div>
                <p className="font-medium">{service.name}</p>
                <p className="text-sm text-primary-foreground/80">
                  {minutes(service.durationMinutes)} · {campaignOfferId&&quote?<><del>{campaignMoney(quote.originalPriceCents)}</del> <strong>{campaignMoney(quote.priceCents)}</strong></>:priceLabel(quote?.priceCents??service.priceCents)}
                </p>
              </div>
              <Button
                variant="quiet"
                size="sm"
                className="shrink-0 border-primary-foreground/40 text-primary-foreground hover:border-gold hover:text-gold"
                onClick={() => setChanging(true)}
              >
                Mudar
              </Button>
            </div>
          ) : (
          <div className="grid gap-6">
            {groups.map((g) => (
              <div key={g.key}>
                <h3 className="mb-2 text-sm font-medium text-gold-deep">{g.title}</h3>
                <ul className="grid gap-2">
                  {g.items.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        aria-pressed={s.id === serviceId}
                        onClick={() => pickService(s.id)}
                        className={cn(
                          'flex w-full cursor-pointer flex-col gap-0.5 border px-4 py-3 text-left transition-colors',
                          s.id === serviceId
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card hover:border-primary',
                        )}
                      >
                        <span className="font-medium">{s.name}</span>
                        <span
                          className={cn(
                            'text-sm',
                            s.id === serviceId ? 'text-primary-foreground/80' : 'text-muted-foreground',
                          )}
                        >
                          {minutes(s.durationMinutes)} · {priceLabel(s.priceCents)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          )}
        </section>

        <section aria-labelledby="passo-dia">
          <StepTitle n={2} idle={!serviceId}>
            <span id="passo-dia">Dia</span>
          </StepTitle>
          {!serviceId && <p className="text-muted-foreground">Escolha primeiro o serviço.</p>}
          {serviceId && !days && !error && <p>A ver a agenda…</p>}
          {visibleDays && visibleDays.every((d) => d.free === 0) && (
            <p>{campaignOfferId?'Não há vagas disponíveis no período desta campanha.':'Não há vagas nas próximas três semanas. Ligue-nos para combinarmos outra data.'}</p>
          )}
          {visibleDays && !quoteError && (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(4.6rem,1fr))] gap-2">
              {visibleDays.map((d) => (
                <DayCell key={d.date} day={d} selected={d.date === date} onSelect={pickDay} />
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="passo-hora">
          <StepTitle n={3} idle={!date}>
            <span id="passo-hora">Hora</span>
          </StepTitle>
          {!date && <p className="text-muted-foreground">Escolha um dia com vagas.</p>}
          {date && !slots && !error && <p>A ver as horas livres…</p>}
          {slots && slots.length === 0 && <p>Este dia ficou sem vagas. Escolha outro dia.</p>}
          {slots && (
            <div className="flex flex-wrap gap-2">
              {slots.map((s) => {
                const on = slot?.startsAt === s.startsAt;
                return (
                  <button
                    key={s.startsAt}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSlot(s)}
                    className={cn(
                      'min-w-[4.5rem] cursor-pointer border px-3 py-2 text-center tabular-nums transition-colors',
                      on ? 'border-primary bg-primary text-primary-foreground' : 'border-primary bg-card hover:bg-gold',
                    )}
                  >
                    {timeOf(s.startsAt)}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <form onSubmit={submit} aria-labelledby="passo-dados" noValidate>
          <StepTitle n={4} idle={!slot}>
            <span id="passo-dados">Os seus dados</span>
          </StepTitle>
          {!slot && <p className="text-muted-foreground">Escolha a hora para continuar.</p>}
          {slot && service && (
            <>
              <p className="mb-5 font-medium">
                {service.name}. {whenLong(slot.startsAt)}.
              </p>
              <Field label="Nome">
                <Input
                  type="text"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={120}
                />
              </Field>
              <p className="mb-3 text-sm text-muted-foreground">Indique um email ou um número de telemóvel (pode fornecer ambos).</p>
              <Field label="Email (opcional se indicar telemóvel)">
                <Input type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required={!phone.trim()} maxLength={200}/>
              </Field>
              <Field label="Telemóvel (opcional se indicar email)">
                <Input type="tel" name="phone" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required={!email.trim()} maxLength={40} placeholder="+351 912 345 678"/>
              </Field>
              <label className="mb-5 flex items-center gap-3 text-sm"><input type="checkbox" checked={reminder} onChange={(e) => setReminder(e.target.checked)}/> Gostaria de receber um lembrete (quando o serviço estiver disponível).</label>
              {phone.trim() && !email.trim() && <p className="mb-4 text-sm text-muted-foreground">O envio automático de SMS ainda não está ativo. A marcação será registada, mas não será enviada confirmação por SMS.</p>}
              {quoteLoading&&<p role="status" className="mb-4 text-sm">A confirmar o preço…</p>}
              {quote&&<p className="mb-4 text-sm">Valor a confirmar: <strong>{campaignOfferId?campaignMoney(quote.priceCents):priceLabel(quote.priceCents)}</strong></p>}
              {submitError && <Notice>{submitError}</Notice>}
              <Button type="submit" size="lg" disabled={sending || quoteLoading || !quote || Boolean(quoteError) || !name.trim() || (!email.trim() && !phone.trim())}>
                {sending ? 'A confirmar…' : 'Confirmar marcação'}
              </Button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
