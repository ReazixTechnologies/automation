import { Navigate, Outlet } from 'react-router-dom';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/hooks/useAuth';
import type { Role } from '@/types/auth';

interface RoleRouteProps {
  allow: Role[];
}

/**
 * Restricts a branch of the route tree to specific roles. Runs inside
 * `ProtectedRoute`, so by this point a user is known to be signed in.
 *
 * The role compared here comes from `/api/auth/me`, which re-reads the database
 * row on every call — it is not a value the browser can set.
 */
export function RoleRoute({ allow }: RoleRouteProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;

  if (!allow.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}
