const TZ = 'Europe/Lisbon';

/** Preço 0 significa "ainda sem preço definido". */
export function priceLabel(cents: number): string {
  if (cents <= 0) return 'Sob consulta';
  return new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function minutes(n: number): string {
  return `${n} min`;
}

/** Hora (HH:mm) de um instante, sempre em hora de Lisboa. */
export function timeOf(iso: string): string {
  return new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(iso));
}

/** Data de hoje em Lisboa no formato yyyy-MM-dd. */
export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

/** Converte yyyy-MM-dd numa Date ao meio-dia local, para a formatação nunca saltar de dia. */
export function parseDay(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function dayShort(s: string): string {
  return new Intl.DateTimeFormat('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' }).format(parseDay(s));
}

export function dayLong(s: string): string {
  return new Intl.DateTimeFormat('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parseDay(s));
}

/** yyyy-MM-dd (Lisboa) de um instante. */
export function dayOfInstant(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));
}

export function whenLong(iso: string): string {
  return `${dayLong(dayOfInstant(iso))}, às ${timeOf(iso)}`;
}
