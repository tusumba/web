import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { publicApi, session } from '../api/client';
import { loginMessage } from '../api/client';
import { registerAccount } from './registration';
import type { RegisterRequest } from './registration';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

type AuthContextValue = {
  status: AuthStatus;
  roles: string[];
  login: (login: string, password: string) => Promise<void>;
  register: (body: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function statusFromSession(): AuthStatus {
  return session.hasActiveAccess() ? 'authenticated' : 'anonymous';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(session.hasSession() ? 'loading' : 'anonymous');
  const [roles, setRoles] = useState<string[]>(session.getRoles());

  useEffect(() => {
    const unsubscribe = session.subscribe(() => { setStatus(statusFromSession()); setRoles(session.getRoles()); });
    if (session.hasSession() && !session.hasActiveAccess()) {
      void session.refresh().then(() => setStatus('authenticated')).catch(() => setStatus('anonymous'));
    }
    return unsubscribe;
  }, []);

  const context = useMemo<AuthContextValue>(() => ({
    status,
    roles,
    login: async (identity, password) => {
      const { data, error } = await publicApi.POST('/v1/auth/login', {
        body: { login: identity.trim(), password },
      });
      if (!data) throw new Error(loginMessage(error));
      session.acceptTokens(data);
      setStatus('authenticated');
    },
    register: async (body) => {
      await registerAccount(body, (request) => publicApi.POST('/v1/auth/register', { body: request }),
        (pair) => session.acceptTokens(pair));
      setStatus('authenticated');
    },
    logout: async () => {
      try {
        await session.logout();
      } finally {
        setStatus('anonymous');
      }
    },
  }), [status, roles]);

  return <AuthContext.Provider value={context}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth должен использоваться внутри AuthProvider');
  return value;
}
