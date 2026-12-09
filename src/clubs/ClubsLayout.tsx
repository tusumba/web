import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export function ClubsLayout() {
  const { status, roles } = useAuth();
  return <div className="clubs-shell">
    <header className="clubs-header"><div className="clubs-header-inner">
      <Link to="/events" className="brand clubs-brand"><span className="brand-icon" /> tusumba</Link>
      <nav aria-label="Основная навигация" className="clubs-nav">
        <NavLink to="/events">Мероприятия</NavLink>
        <NavLink to="/clubs">Секции</NavLink>
        {status === 'authenticated' ? <>
          <NavLink to="/account/registrations">Мои записи</NavLink>
          <Link to="/account">Аккаунт</Link>
          {roles.includes('moderator') && <Link to="/moderation/applications">Модерация</Link>}
        </> : status === 'anonymous' ? <><Link to="/login">Войти</Link><Link to="/register" className="clubs-button">Регистрация</Link></> : <span className="clubs-muted">Вход…</span>}
      </nav>
    </div></header>
    <main className="clubs-content"><Outlet /></main>
    <footer className="clubs-footer">Tusumba · События и секции</footer>
  </div>;
}
