import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../clubs/components';
import { useResource } from '../clubs/useResource';

async function getProfile(signal: AbortSignal) {
  const { data } = await api.GET('/v1/me', { signal, cache: 'no-store' });
  if (!data) throw new Error('Профиль недоступен');
  return data;
}

export function AccountPage() {
  const { logout, roles, loggingOut } = useAuth();
  const { resource, retry } = useResource('profile', getProfile);

  return <div className="account-profile">
    <section className="clubs-hero">
      <p className="clubs-kicker">ЛИЧНЫЙ КАБИНЕТ</p>
      {resource.status === 'ready' ? <>
        <h1>{resource.data.nickname}</h1>
        <p>{resource.data.email}</p>
      </> : resource.status === 'loading' ? <p role="status">Загружаем профиль…</p>
        : <ErrorState text="Не удалось загрузить профиль" retry={retry}/>}
    </section>
    <section className="club-panel account-tools" aria-label="Разделы аккаунта">
      <Link to="/events/new" className="clubs-button">Предложить мероприятие</Link>
      <Link to="/account/applications" className="clubs-outline">Мои заявки</Link>
      <Link to="/account/tickets" className="clubs-outline">Мои билеты</Link>
      <Link to="/account/registrations" className="clubs-button">Мои записи</Link>
      <Link to="/account/friends" className="clubs-button">Друзья</Link>
      {roles.includes('moderator') && <Link className="clubs-outline" to="/moderation/applications">Кабинет модератора</Link>}
    </section>
    <button type="button" className="clubs-outline account-logout" onClick={() => void logout()} disabled={loggingOut}>
      {loggingOut ? 'Выходим…' : 'Выйти из аккаунта'}
    </button>
  </div>;
}
