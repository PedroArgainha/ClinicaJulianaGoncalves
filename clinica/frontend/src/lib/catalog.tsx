import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getCategories, getServices, type Category, type Service } from '@/lib/api';

type CatalogValue = {
  categories: Category[];
  services: Service[];
  loading: boolean;
  error: string;
  reload: () => void;
};

const CatalogContext = createContext<CatalogValue | null>(null);

/** Carrega uma só vez as categorias e os serviços, para o cabeçalho, a página inicial e a reserva partilharem. */
export function CatalogProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getCategories(), getServices()])
      .then(([c, s]) => {
        if (!active) return;
        setCategories(c);
        setServices(s);
        setError('');
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const value = useMemo(
    () => ({ categories, services, loading, error, reload }),
    [categories, services, loading, error, reload],
  );
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog tem de ser usado dentro de CatalogProvider');
  return ctx;
}
