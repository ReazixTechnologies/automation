import { useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { homePathForRole } from '@/config/roles';
import { useAuth } from '@/hooks/useAuth';

export default function NotFoundPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <AuthLayout showAchievements={false}>
      <div className="flex flex-col items-center py-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-navy-50">
          <Compass aria-hidden="true" className="size-7 text-navy" />
        </span>

        <p className="mt-5 text-4xl font-bold tracking-tight text-navy">404</p>
        <h1 className="mt-1.5 text-xl font-bold text-navy">Page not found</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
          The page you are looking for does not exist in SmartAttend Pro.
        </p>

        <Button
          className="mt-6"
          onClick={() => navigate(user ? homePathForRole(user.role) : '/login', { replace: true })}
        >
          {user ? 'Return to dashboard' : 'Go to sign in'}
        </Button>
      </div>
    </AuthLayout>
  );
}
