import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Consent = { version: number; externalMedia: boolean; updatedAt: string };
type CookieValue = {
  allowGoogleMaps: boolean;
  enableGoogleMaps: () => void;
  openPreferences: () => void;
};

const KEY = 'clinica_cookie_consent_v1';
const VERSION = 1;
const CookieContext = createContext<CookieValue | null>(null);

function loadGoogleMapsPreference() {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Consent | null;
    return stored?.version === VERSION && typeof stored.externalMedia === 'boolean' ? stored.externalMedia : null;
  } catch {
    return null;
  }
}

export function useCookieConsent(): CookieValue {
  const ctx = useContext(CookieContext);
  if (!ctx) throw new Error('useCookieConsent tem de ser usado dentro de CookieConsentProvider');
  return ctx;
}

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [mapsPreference, setMapsPreference] = useState(loadGoogleMapsPreference);
  const allowGoogleMaps = mapsPreference === true;
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [pendingMaps, setPendingMaps] = useState(false);

  useEffect(() => {
    const syncPreference = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || (event.key !== KEY && event.key !== null)) return;
      const allowed = loadGoogleMapsPreference();
      setMapsPreference(allowed);
      setPendingMaps(allowed === true);
    };
    window.addEventListener('storage', syncPreference);
    return () => window.removeEventListener('storage', syncPreference);
  }, []);

  const choose = useCallback((allowed: boolean) => {
    const consent: Consent = { version: VERSION, externalMedia: allowed, updatedAt: new Date().toISOString() };
    try {
      localStorage.setItem(KEY, JSON.stringify(consent));
    } catch {
      // Sem armazenamento, a escolha aplica-se à página atual.
    }
    setMapsPreference(allowed);
    setPendingMaps(allowed);
    setPrefsOpen(false);
  }, []);

  const enableGoogleMaps = useCallback(() => choose(true), [choose]);
  const openPreferences = useCallback(() => {
    setPendingMaps(allowGoogleMaps);
    setPrefsOpen(true);
  }, [allowGoogleMaps]);

  const value = useMemo(
    () => ({ allowGoogleMaps, enableGoogleMaps, openPreferences }),
    [allowGoogleMaps, enableGoogleMaps, openPreferences],
  );

  return (
    <CookieContext.Provider value={value}>
      {children}
      {mapsPreference === null && (
        <aside aria-labelledby="cookie-banner-title" className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card p-4 shadow-2xl sm:p-6">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="max-w-3xl">
              <h2 id="cookie-banner-title" className="font-medium">Respeitamos a sua privacidade</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Utilizamos tecnologias necessárias ao funcionamento do website e, com a sua autorização, conteúdos externos que podem melhorar a sua experiência de navegação.        
               </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button type="button" variant="outline" size="sm" className="min-w-24" onClick={() => choose(false)}>Rejeitar</Button>
              <Button type="button" size="sm" className="min-w-24 bg-[#93714B] text-white hover:bg-[#795A37] hover:text-white" onClick={enableGoogleMaps}>Aceitar</Button>
            </div>
          </div>
        </aside>
      )}
      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preferências de privacidade</DialogTitle>
            <DialogDescription>
              Ao ativar o Google Maps, poderão ser transmitidos dados para o Google.
            </DialogDescription>
          </DialogHeader>

          <label className="mt-5 flex items-center justify-between gap-4 border border-border p-4 text-sm font-medium">
            Permitir Google Maps
            <input
              type="checkbox"
              checked={pendingMaps}
              onChange={event => setPendingMaps(event.target.checked)}
              className="h-4 w-4 accent-gold-deep"
            />
          </label>

          <DialogFooter>
            <Button onClick={() => choose(pendingMaps)}>Guardar preferências</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CookieContext.Provider>
  );
}
