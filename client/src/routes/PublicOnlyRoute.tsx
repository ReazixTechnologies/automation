import { Navigate, Outlet } from 'react-router-dom';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { homePathForRole } from '@/config/roles';
import { useAuth } from '@/hooks/useAuth';

/**
 * Keeps an already-signed-in user off the login and registration screens —
 * they are sent straight to their own portal instead of being asked to
 * authenticate again.
 */
export function PublicOnlyRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (user) return <Navigate to={homePathForRole(user.role)} replace />;

  return <Outlet />;
}
