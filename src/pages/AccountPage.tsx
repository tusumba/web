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

const paths = {
  friends: 'M15.5 20.5V19c0-3.1-2.7-5-6.5-5s-6.5 1.9-6.5 5v1.5 M9 10.5a3.75 3.75 0 1 1 0-7.5a3.75 3.75 0 1 1 0 7.5Z M15.5 3.5a3.6 3.6 0 0 1 0 7 M17.5 14.5q4 1 4 5V20',
  applications: 'M15 5h2.5Q20 5 20 7.5v11Q20 21 17.5 21h-11Q4 21 4 18.5V7.5Q4 5 6.5 5H9 M10.5 3h3Q15 3 15 4.5v1Q15 7 13.5 7h-3Q9 7 9 5.5v-1Q9 3 10.5 3Z M8.5 12h7M8.5 16h4',
  moderation: 'M12 2L20 5V11Q20 18 12 22Q4 18 4 11V5Z M8.5 11.5L11 14L15.5 9.5',
  exit: 'M10 3H6Q3 3 3 6V18Q3 21 6 21H10 M9 12H21M16 7L21 12L16 17',
  user: 'M5 20Q5 14 12 14T19 20 M12 11a4 4 0 1 1 0-8a4 4 0 1 1 0 8Z',
  new: 'M12 4v16M4 12h16',
  arrow: 'M9 6l6 6-6 6',
  diagonal: 'M6 18L18 6H7M18 6V17',
};

function Glyph({ name }: { name: keyof typeof paths }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85"
    strokeLinecap="round" strokeLinejoin="round" width="22" height="22" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}

function Action({ to, title, icon }: {
  to: string; title: string; icon: 'moderation' | 'friends' | 'applications';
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
