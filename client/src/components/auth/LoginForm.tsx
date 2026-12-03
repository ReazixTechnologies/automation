import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Mail } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { TextField } from '@/components/ui/TextField';
import { homePathForRole } from '@/config/roles';
import { useAuth } from '@/hooks/useAuth';
import { ApiRequestError } from '@/lib/api';
import { loginFormSchema, type LoginFormValues } from '@/lib/validation';
import { DemoAccounts } from './DemoAccounts';

interface LocationState {
  /** Set by ProtectedRoute so we can return the user where they were headed. */
  from?: string;
  notice?: string;
}

export function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as LocationState;

  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(state.notice ?? null);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { identifier: '', password: '', remember: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setNotice(null);

    try {
      const user = await login(values);
      // Return the user to the page that bounced them here, but only if their
      // role is actually allowed there; otherwise start at their own portal.
      const target = state.from && state.from.startsWith(homePathForRole(user.role))
        ? state.from
        : homePathForRole(user.role);
      navigate(target, { replace: true });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        // Map any per-field messages onto the fields themselves…
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          if (field === 'identifier' || field === 'password') {
            setError(field, { type: 'server', message });
          }
        }
        // …and always show the headline message.
        setFormError(error.message);
        return;
      }
      setFormError('Something went wrong while signing in. Please try again.');
    }
  });

  const fillDemoAccount = (email: string, password: string) => {
    setFormError(null);
    setValue('identifier', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  };

  return (
    <div>
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Welcome back</h1>
        <p className="mt-1 text-sm text-muted">Sign in to SmartAttend Pro</p>
      </header>

      {notice && (
        <Alert tone="success" className="mt-5">
          {notice}
        </Alert>
      )}

      {formError && (
        <Alert tone="error" className="mt-5">
          {formError}
        </Alert>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-4">
        <TextField
          label="Email / Username"
          type="text"
          autoCapitalize="none"
          autoComplete="username"
          spellCheck={false}
          placeholder="Email or username"
          icon={<Mail className="size-4" />}
          error={errors.identifier?.message}
          hint="Your email (institutional or Gmail), or the username your administrator set for you."
          {...register('identifier')}
        />

        <PasswordInput
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          icon={<KeyRound className="size-4" />}
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              className="size-4 rounded border-line-strong accent-[--color-navy]"
              {...register('remember')}
            />
            Remember me
          </label>

          <Link
            to="/forgot-password"
            className="text-sm font-medium text-navy underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" isLoading={isSubmitting} loadingLabel="Signing in…" fullWidth>
          Login
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        Don&rsquo;t have an account?{' '}
        <Link to="/register" className="font-semibold text-navy underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>

      <DemoAccounts onSelect={fillDemoAccount} className="mt-6" />
    </div>
  );
}
