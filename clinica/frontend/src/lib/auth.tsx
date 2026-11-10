import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { LoginResult } from '@/lib/api';

const KEY = 'clinica.session';

type AuthValue = {
  session: LoginResult | null;
  signIn: (data: LoginResult) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

function read(): LoginResult | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as LoginResult | null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<LoginResult | null>(read);

  const signIn = useCallback((data: LoginResult) => {
    setSession(data);
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // armazenamento indisponível: a sessão dura até fechar o separador
    }
  }, []);

  const signOut = useCallback(() => {
    setSession(null);
    try {
      localStorage.removeItem(KEY);
    } catch {
      // ignorar
    }
  }, []);

  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth tem de ser usado dentro de AuthProvider');
  return ctx;
}
