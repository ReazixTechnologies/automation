import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Alert } from '@/components/ui/Alert';

/**
 * Self-service password reset is not implemented.
 *
 * Rather than showing an email field that silently does nothing, this screen
 * says plainly that recovery goes through the department office. A working
 * reset flow needs mail delivery and signed reset tokens, which are out of
 * scope for Module 1.
 */
export default function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Forgot your password?</h1>
        <p className="mt-1 text-sm text-muted">Here is how to regain access to your account.</p>
      </header>

      <Alert tone="info" title="Automated reset is not available yet" className="mt-6">
        SmartAttend Pro does not send password-reset emails at this stage. Please contact the
        department office and your password will be reset for you after identity verification.
      </Alert>

      <dl className="mt-6 flex flex-col gap-4">
        <div className="flex gap-3 rounded-[--radius-field] border border-line bg-canvas p-4">
          <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy" />
          <div>
            <dt className="text-sm font-semibold text-ink">Department office</dt>
            <dd className="mt-0.5 text-sm text-muted">
              Visit the Department of Information Technology office with your institute ID card.
            </dd>
          </div>
        </div>

        <div className="flex gap-3 rounded-[--radius-field] border border-line bg-canvas p-4">
          <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-navy" />
          <div>
            <dt className="text-sm font-semibold text-ink">Administrator</dt>
            <dd className="mt-0.5 text-sm text-muted">
              A SmartAttend Pro administrator can reset the password on your account directly.
            </dd>
          </div>
        </div>
      </dl>

      <p className="mt-6 text-center text-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-navy underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to login
        </Link>
      </p>
    </AuthLayout>
  );
}
