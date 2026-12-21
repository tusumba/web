import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export function ProtectedRoute() {
  const { status, signedOut } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <main className="loading">Восстанавливаем сессию…</main>;
  if (status !== 'authenticated') {
    const from = signedOut && location.pathname.startsWith('/moderation')
      ? '/account'
      : location.pathname + location.search + location.hash;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return <Outlet />;
}
