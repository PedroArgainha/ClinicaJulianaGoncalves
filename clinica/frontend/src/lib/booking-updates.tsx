import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { getNewBookingCount, type NewBookingCount } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const changedEvent = 'clinica:bookings-changed';
function readSeen(key: string): string | undefined {
  try {
    const value = localStorage.getItem(key);
    return value && Number.isFinite(Date.parse(value)) ? value : undefined;
  } catch { return undefined; }
}

type Updates = {
  unread: number | null;
  capture: () => Promise<NewBookingCount>;
  lastViewed: () => string | undefined;
  markViewed: (asOf: string) => void;
};
const UpdatesContext = createContext<Updates | null>(null);

/** A referência é por conta/navegador; só avança depois de uma consulta bem-sucedida. */
function AccountBookingUpdates({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const { session, endExpiredSession } = useAuth();
  const seen = useRef(readSeen(storageKey));
  const [unread, setUnread] = useState<number | null>(null);
  const capture = useCallback(() => getNewBookingCount(session!.token, seen.current), [session]);
  const lastViewed=useCallback(()=>seen.current,[]);
  const markViewed = useCallback((asOf: string) => {
    if (seen.current && Date.parse(seen.current) >= Date.parse(asOf)) return;
    seen.current = asOf;
    try { localStorage.setItem(storageKey, asOf); } catch { /* A referência fica em memória nesta sessão. */ }
    setUnread(0);
  }, [storageKey]);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    const refresh = async () => {
      if (inFlight || document.visibilityState === 'hidden') return;
      inFlight = true;
      const baseline = seen.current;
      try {
        const result = await capture();
        if (active && baseline === seen.current) setUnread(result.count);
      } catch (e) {
        if (active) {
          setUnread(null);
          if ((e as { status?: number }).status === 401) endExpiredSession();
        }
      } finally { inFlight = false; }
    };
    const sync = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      seen.current = readSeen(storageKey);
      void refresh();
    };
    const pushMessage=(event:MessageEvent)=>{if(event.data?.type==='clinica:new-booking')window.dispatchEvent(new Event(changedEvent));};
    navigator.serviceWorker?.addEventListener('message',pushMessage);
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 30000);
    window.addEventListener('focus', refresh);
    window.addEventListener(changedEvent, refresh);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('storage', sync);
    return () => {
      active = false;
      navigator.serviceWorker?.removeEventListener('message',pushMessage);
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(changedEvent, refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('storage', sync);
    };
  }, [capture, endExpiredSession, storageKey]);

  return <UpdatesContext.Provider value={{ unread, capture, markViewed, lastViewed }}>{children}</UpdatesContext.Provider>;
}

export function BookingUpdatesProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  if (!session) return <>{children}</>;
  const key = `clinica.bookings.lastViewed.${session.id}`;
  return <AccountBookingUpdates key={key} storageKey={key}>{children}</AccountBookingUpdates>;
}
export function useBookingUpdates() {
  const value = useContext(UpdatesContext);
  if (!value) throw new Error('BookingUpdatesProvider em falta.');
  return value;
}
