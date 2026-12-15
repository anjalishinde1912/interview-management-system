import { Navigate, Outlet, useLocation } from 'react-router';
import { FullPageMessage } from '@/shared/layout/FullPageMessage';
import type { Role } from '@/shared/types/roles';
import { useAuth } from './useAuth';

/**
 * Route guard (UI only; the API enforces the real rules).
 * - not signed in → /login
 * - signed in, no role → /no-access
 * - `roles` given and the user's role is not in it → /dashboard
 */
export function RequireAuth({ roles }: { roles?: Role[] }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!user.role) return <Navigate to="/no-access" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;

  return <Outlet />;
}
