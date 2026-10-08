import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { ROLE_CONFIG, homePathForRole } from '@/config/roles';
import { useAuth } from '@/hooks/useAuth';

export default function UnauthorizedPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <AuthLayout showAchievements={false}>
      <div className="flex flex-col items-center py-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-crimson-50">
          <ShieldAlert aria-hidden="true" className="size-7 text-crimson" />
        </span>

        <p className="mt-5 text-4xl font-bold tracking-tight text-crimson">403</p>
        <h1 className="mt-1.5 text-xl font-bold text-navy">Access restricted</h1>

        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
          You do not have permission to access this page.
          {user && (
            <>
              {' '}
              Your account is signed in as a{' '}
              <strong className="font-semibold text-ink">{ROLE_CONFIG[user.role].label}</strong>,
              which does not include this area.
            </>
          )}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {user ? (
            <Button onClick={() => navigate(homePathForRole(user.role), { replace: true })}>
              Return to dashboard
            </Button>
          ) : (
            <Button onClick={() => navigate('/login', { replace: true })}>Go to sign in</Button>
          )}

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy underline-offset-4 hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Sign in as a different user
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
