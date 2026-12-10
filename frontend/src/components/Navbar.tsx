import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `rounded-full px-3.5 py-1.5 text-sm font-semibold transition focus:ring-4 focus:ring-white/30 focus:outline-none ${
    isActive
      ? 'bg-white text-indigo-800 shadow-sm'
      : 'text-indigo-100 hover:bg-white/10 hover:text-white'
  }`;
}

/**
 * Role-aware top navigation. Links mirror the route guards
 * (Admin only for ADMIN), but the guards and the API remain the
 * enforcement — hiding a link is never the security control.
 */
export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="bg-gradient-to-r from-indigo-950 via-indigo-800 to-violet-800 shadow-md">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-xl focus:ring-4 focus:ring-white/30 focus:outline-none"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-lg shadow-sm"
          >
            🎟️
          </span>
          <span className="text-xl font-extrabold tracking-tight text-white">
            EventHub
          </span>
        </Link>

        <nav aria-label="Primary" className="flex flex-wrap items-center gap-1.5">
          {user && (
            <>
              <NavLink to="/" end className={navLinkClass}>
                Events
              </NavLink>
              <NavLink to="/my-bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden text-sm font-medium text-indigo-100 sm:block">
                {user.name}
                <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-xs font-bold tracking-wide text-white">
                  {user.role}
                </span>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-indigo-800 shadow-sm transition hover:bg-indigo-50 focus:ring-4 focus:ring-white/40 focus:outline-none"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClass}>
                Log in
              </NavLink>
              <NavLink to="/register" className={navLinkClass}>
                Register
              </NavLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
