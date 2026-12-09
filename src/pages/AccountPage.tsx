import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export function AccountPage() {
  const { logout, roles } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function handleLogout() {
    setBusy(true);
    try {
      await logout();
    } catch {
      setError('Сервер не подтвердил выход. Локальные токены удалены.');
    } finally {
      setBusy(false);
      navigate('/login', { replace: true });
    }
  }
  return <main className="account-layout">
    <header><div className="brand"><span className="brand-icon" /> tusumba</div></header>
    <section className="account-card">
      <p className="eyebrow teal">АККАУНТ</p>
      <h1>Ты в Tusumba!</h1>
      <p className="muted">Находи интересные мероприятия и секции. Остальные функции аккаунта будут подключены в следующих задачах.</p>
      <p><Link to="/account/registrations" className="mod-action">Мои записи</Link></p>
      <p><Link to="/events" className="mod-action">Открыть каталог мероприятий</Link></p>
      <p><Link to="/clubs" className="mod-action">Открыть каталог секций</Link></p>
      {roles.includes('moderator') && <p><Link to="/moderation/applications" className="mod-action">Перейти к заявкам модератора</Link></p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <button type="button" className="primary-button" onClick={() => void handleLogout()} disabled={busy}>{busy ? 'Выходим…' : 'Выйти из аккаунта'}</button>
    </section>
  </main>;
}
