import { Glyph } from '../components/Glyph';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../clubs/components';
import { useResource } from '../clubs/useResource';
import cover from './profile/profile_cover.svg';
import ticket from './profile/profile_ticket.svg';
import calendar from './profile/profile_calendar.svg';
import './profile/profile.css';

async function getProfile(signal: AbortSignal) {
  const { data } = await api.GET('/v1/me', { signal, cache: 'no-store' });
  if (!data) throw new Error('Профиль недоступен');
  return data;
}

function Action({ to, title, icon }: {
  to: string; title: string; icon: 'moderation' | 'friends' | 'applications' | 'sliders' | 'bookmark' | 'calendar';
}) {
  return <Link to={to} className="pf-row">
    <span className={'pf-icon pf-' + icon}><Glyph name={icon} /></span>
    <span>{title}</span>
    <Glyph name="arrow" />
  </Link>;
}

export function AccountPage() {
  const { logout, roles, loggingOut } = useAuth();
  const { resource, retry } = useResource('profile', getProfile);
  const user = resource.status === 'ready' ? resource.data : null;
  const moderator = user?.global_role === 'moderator';
  const initial = Array.from(user?.nickname.trim().replace(/^@+/, '') ?? '')[0]?.toUpperCase();

  return <div className="account-profile pf-page">
    <p className="pf-title">Личный кабинет</p>
    <section className="pf-id" aria-label="Профиль">
      <img className="pf-cover" src={cover} alt="" width="360" height="112" />
      {user ? <div className="pf-bio">
        <div className="pf-id-top">
          <span className="pf-avatar" aria-hidden="true">{initial || '?'}</span>
          <span className={'pf-badge ' + (moderator ? 'pf-moderation' : 'pf-applications')}>
            <Glyph name={moderator ? 'moderation' : 'user'} />
            {moderator ? 'Модератор' : 'Пользователь'}
          </span>
        </div>
        <h1 dir="auto">{user.nickname}</h1>
        <p dir="auto">{user.email}</p>
      </div> : resource.status === 'loading' ? <p className="pf-loading" role="status">Загружаем профиль…</p>
        : <ErrorState text="Не удалось загрузить профиль" retry={retry}/>}
    </section>
    <section className="account-tools pf-tools" aria-label="Разделы аккаунта">
      <div className="pf-shortcuts">
        <Link to="/account/tickets" className="pf-tile pf-tickets">
          <img src={ticket} width="56" height="47" alt="" /><Glyph name="diagonal" />
          <span>Мои билеты</span>
        </Link>
        <Link to="/account/registrations" className="pf-tile pf-records">
          <img src={calendar} width="56" height="47" alt="" /><Glyph name="diagonal" />
          <span>Мои записи</span>
        </Link>
      </div>
      <div className="pf-list">
        <Action to="/account/friends" title="Друзья" icon="friends" />
        <Action to="/account/invitations" title="Приглашения" icon="calendar" />
        <Action to="/account/notifications" title="Уведомления" icon="sliders" />
        <Action to="/account/complaints" title="Мои жалобы" icon="bookmark" />
        <Action to="/account/applications" title="Мои заявки" icon="applications" />
        {roles.includes('moderator') &&
          <Action to="/moderation/applications" title="Кабинет модератора" icon="moderation" />}
      </div>
      <Link to="/events/new" className="pf-new"><Glyph name="new" />Предложить мероприятие</Link>
    </section>
    <button type="button" className="account-logout pf-logout" onClick={() => void logout()} disabled={loggingOut}>
      <Glyph name="exit" />{loggingOut ? 'Выходим…' : 'Выйти из аккаунта'}
    </button>
  </div>;
}
