import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth-context';

/**
 * Route guards (≈ Spring Security's authenticated() and
 * hasRole('ADMIN') matchers, enforced client-side for UX; the
 * API re-checks every request, so these are never the security
 * boundary).
 */

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export function AdminRoute({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!isAdmin) {
    return (
      <Navigate
        to="/"
        replace
        state={{ notice: 'Admin access is required for that page.' }}
      />
    );
  }
  return <>{children}</>;
}
