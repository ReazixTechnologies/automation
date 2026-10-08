import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/hooks/useAuth';

/**
 * Gate for any route that requires a signed-in user.
 *
 * This is a usability guard, not the security boundary — it stops an
 * unauthenticated visitor from rendering a portal shell whether they arrive by
 * link or by typing the URL. The actual protection is server-side: every API
 * route behind `authenticateToken` refuses a request without a valid session,
 * so hiding or showing a page in the browser changes nothing about what data
 * can be reached.
 */
export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  // Wait for the session check before deciding, so a refresh on a protected
  // page does not flash the login screen.
  if (isLoading) return <LoadingScreen />;

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname,
          notice: null,
        }}
      />
    );
  }

  return <Outlet />;
}
