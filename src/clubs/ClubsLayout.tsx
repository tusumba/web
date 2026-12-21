import { Glyph } from '../components/Glyph';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { authOrigin } from '../auth/returnPath';
import { useAuth } from '../auth/AuthContext';

export function ClubsLayout() {
  const { status, roles } = useAuth();
  const origin = authOrigin(useLocation());
  const signedIn = status === 'authenticated';
  return <div className="clubs-shell">
    <header className="clubs-header"><div className="clubs-header-inner">
      <Link to="/events" className="brand clubs-brand"><span className="brand-icon" /> tusumba</Link>
      <nav aria-label="Основная навигация" className="clubs-nav">
        <NavLink to="/events"><Glyph name="calendar" />Мероприятия</NavLink>
        <NavLink to="/clubs"><Glyph name="grid" />Секции</NavLink>
        {signedIn && <NavLink to="/account/registrations"><Glyph name="bookmark" />Мои записи</NavLink>}
        {signedIn && <NavLink to="/account/friends"><Glyph name="friends" />Друзья</NavLink>}
        {signedIn && roles.includes('moderator') && <Link to="/moderation/applications"><Glyph name="moderation" />Модерация</Link>}
      </nav>
      <div className="clubs-user">
        {signedIn ? <NavLink to="/account" end className="clubs-outline"><Glyph name="user" />Аккаунт</NavLink>
          : status === 'anonymous' ? <>
            <Link to="/login" state={origin}>Войти</Link>
            <Link to="/register" state={origin} className="clubs-button">Регистрация</Link>
          </> : <span className="clubs-muted" role="status">Вход…</span>}
      </div>
    </div></header>
    <main className="clubs-content"><Outlet /></main>
    <footer className="clubs-footer">Tusumba · События и секции</footer>
  </div>;
}
