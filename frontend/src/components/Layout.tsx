import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Logo } from './Logo';

export function Layout() {
  const { email, role, logout } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Logo />
        <nav>
          <NavLink to="/dashboard" className="nav-link">Dashboard</NavLink>
          <NavLink to="/patients" className="nav-link">Patients</NavLink>
        </nav>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="user">
            <span className="avatar">{email?.charAt(0).toUpperCase()}</span>
            <div>
              <div className="user-email">{email}</div>
              {role && <div className="user-role">{role}</div>}
            </div>
          </div>
          <button className="button secondary" onClick={logout}>Sign out</button>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
