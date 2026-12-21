import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { publicApi, session, loginMessage } from '../api/client';
import { registerAccount } from './registration';
import type { RegisterRequest } from './registration';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

type AuthContextValue = {
  status: AuthStatus;
  roles: string[];
  logoutFailed: boolean;
  loggingOut: boolean;
  signedOut: boolean;
  login: (login: string, password: string, signal: AbortSignal) => Promise<void>;
  register: (body: RegisterRequest, signal: AbortSignal) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function statusFromSession(): AuthStatus {
  return session.hasActiveAccess() ? 'authenticated' : 'anonymous';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() =>
    session.hasSession() && !session.hasActiveAccess() ? 'loading' : statusFromSession()
  );
  const [logoutState, setLogoutState] = useState<'idle' | 'pending' | 'failed' | 'done'>('idle');
  const [roles, setRoles] = useState<string[]>(session.getRoles());

  useEffect(() => {
    const unsubscribe = session.subscribe(() => {
      setStatus(statusFromSession());
      setRoles(session.getRoles());
      if (session.hasActiveAccess()) setLogoutState(current => current === 'pending' ? current : 'idle');
    });
    if (session.hasSession() && !session.hasActiveAccess()) {
      // acceptTokens / clear уведомляют подписчиков, в том числе при ротации.
      void session.refresh().catch(() => setStatus(statusFromSession()));
    }
    return unsubscribe;
  }, []);

  const context = useMemo<AuthContextValue>(() => ({
    status,
    roles,
    logoutFailed: logoutState === 'failed',
    loggingOut: logoutState === 'pending',
    signedOut: logoutState !== 'idle',
    login: async (identity, password, signal) => {
      const { data, error } = await publicApi.POST('/v1/auth/login', {
        body: { login: identity.trim(), password }, signal,
      }).catch(() => { throw new Error(loginMessage(null)); });
      if (!data) throw new Error(loginMessage(error));
      if (!signal.aborted) session.acceptTokens(data);
    },
    register: async (body, signal) => {
      await registerAccount(body, (request) => publicApi.POST('/v1/auth/register', { body: request, signal }),
        (pair) => { if (!signal.aborted) session.acceptTokens(pair); });
    },
    logout: async () => {
      if (logoutState === 'pending') return;
      setLogoutState('pending');
      try {
        await session.logout();
        setLogoutState('done');
      } catch {
        // SessionManager уже удалил токены. Сохраняем предупреждение при смене страницы.
        setLogoutState('failed');
      }
    },
  }), [status, roles, logoutState]);

  return <AuthContext.Provider value={context}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth должен использоваться внутри AuthProvider');
  return value;
}
