import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Consent = { version: number; externalMedia: boolean; updatedAt: string };

type CookieValue = {
  canUseExternalMedia: boolean;
  openPreferences: () => void;
};

const KEY = 'clinica_cookie_consent_v1';
const VERSION = 1;

const CookieContext = createContext<CookieValue | null>(null);

function load(): Consent | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Consent | null;
    if (!parsed || parsed.version !== VERSION || typeof parsed.externalMedia !== 'boolean') return null;
    return parsed;
  } catch {
    return null;
  }
}

function save(externalMedia: boolean): Consent {
  const consent: Consent = { version: VERSION, externalMedia, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(KEY, JSON.stringify(consent));
  } catch {
    // sem armazenamento: a escolha vale só nesta visita
  }
  return consent;
}

export function useCookieConsent(): CookieValue {
  const ctx = useContext(CookieContext);
  if (!ctx) throw new Error('useCookieConsent tem de ser usado dentro de CookieConsentProvider');
  return ctx;
}

/**
 * O site só usa armazenamento estritamente necessário (a sessão das colaboradoras).
 * O mapa do Google é conteúdo externo e só carrega depois de a pessoa aceitar.
 */
export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [consent, setConsent] = useState<Consent | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [pendingMedia, setPendingMedia] = useState(false);

  useEffect(() => {
    const stored = load();
    setConsent(stored);
    setPendingMedia(stored?.externalMedia ?? false);
    setReady(true);
  }, []);

  const choose = useCallback((externalMedia: boolean) => {
    setConsent(save(externalMedia));
    setPendingMedia(externalMedia);
    setPrefsOpen(false);
  }, []);

  const openPreferences = useCallback(() => {
    setPendingMedia(consent?.externalMedia ?? false);
    setPrefsOpen(true);
  }, [consent?.externalMedia]);

  const value = useMemo(
    () => ({ canUseExternalMedia: consent?.externalMedia ?? false, openPreferences }),
    [consent?.externalMedia, openPreferences],
  );

  const showBanner = ready && consent === null;

  return (
    <CookieContext.Provider value={value}>
      {children}

      {showBanner && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card p-4 shadow-2xl sm:p-6">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="max-w-3xl">
              <p className="font-medium">Cookies e conteúdos externos</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Só usamos o que é necessário para o site funcionar. O mapa do Google só carrega se o autorizar.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="quiet" size="sm" onClick={openPreferences}>
                Personalizar
              </Button>
              <Button variant="outline" size="sm" onClick={() => choose(false)}>
                Só o necessário
              </Button>
              <Button size="sm" onClick={() => choose(true)}>
                Aceitar tudo
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preferências de cookies</DialogTitle>
            <DialogDescription>
              Escolha o que autoriza. O necessário mantém o site a funcionar e não pode ser desligado.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-5 space-y-3">
            <label className="flex items-start justify-between gap-4 border border-border p-4">
              <span>
                <span className="block text-sm font-medium">Necessários</span>
                <span className="mt-1 block text-xs text-muted-foreground">Sessão das colaboradoras e segurança.</span>
              </span>
              <input type="checkbox" checked disabled className="mt-1 h-4 w-4 accent-gold-deep" />
            </label>
            <label className="flex items-start justify-between gap-4 border border-border p-4">
              <span>
                <span className="block text-sm font-medium">Conteúdos externos (Google Maps)</span>
                <span className="mt-1 block text-xs text-muted-foreground">Necessário para mostrar o mapa.</span>
              </span>
              <input
                type="checkbox"
                checked={pendingMedia}
                onChange={(e) => setPendingMedia(e.target.checked)}
                className="mt-1 h-4 w-4 accent-gold-deep"
              />
            </label>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => choose(false)}>
              Só o necessário
            </Button>
            <Button onClick={() => choose(pendingMedia)}>Guardar preferências</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CookieContext.Provider>
  );
}
