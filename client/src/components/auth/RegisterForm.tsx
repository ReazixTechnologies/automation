import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, GraduationCap, KeyRound, Mail, Phone, Presentation, User } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/hooks/useAuth';
import { api, ApiRequestError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { describePasswordStrength, registerFormSchema, type RegisterFormValues } from '@/lib/validation';
import type { StudentOptions } from '@/types/student';

type RegisterOptions = Pick<StudentOptions, 'departments' | 'courses' | 'years' | 'divisions'>;
const STUDENT_FIELDS = ['prn', 'rollNumber', 'mobile', 'department', 'course', 'year', 'division'] as const;

const REDIRECT_DELAY_MS = 2200;

const ROLE_OPTIONS = [
  {
    value: 'STUDENT' as const,
    label: 'Student',
    icon: GraduationCap,
    note: 'Immediate access',
  },
  {
    value: 'TEACHER' as const,
    label: 'Teacher',
    icon: Presentation,
    note: 'Needs approval',
  },
];

export function RegisterForm() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();

  const [formError, setFormError] = useState<string | null>(null);
  const [options, setOptions] = useState<RegisterOptions | null>(null);
  const [success, setSuccess] = useState<{ message: string; requiresApproval: boolean } | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      role: 'STUDENT',
      acceptedTerms: false as unknown as true,
      prn: '',
      rollNumber: '',
      mobile: '',
      department: '',
      course: '',
      year: '',
      division: '',
    },
  });

  useEffect(() => {
    let cancelled = false;
    api
      .get<RegisterOptions>('/auth/register-options')
      .then((result) => {
        if (!cancelled) setOptions(result);
      })
      .catch(() => {
        if (!cancelled) setFormError('Could not load department and class lists. Please refresh the page.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedRole = watch('role');
  const password = watch('password');
  const strength = describePasswordStrength(password ?? '');

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      // Teachers don't have student details; don't send the empty fields.
      const payload = { ...values };
      if (values.role !== 'STUDENT') for (const field of STUDENT_FIELDS) delete payload[field];

      const result = await registerAccount(payload as Parameters<typeof registerAccount>[0]);
      setSuccess({ message: result.message, requiresApproval: result.requiresApproval });

      // Let the confirmation land before handing over to the login screen.
      window.setTimeout(() => {
        navigate('/login', { replace: true, state: { notice: result.message } });
      }, REDIRECT_DELAY_MS);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          if (field in values) {
            setError(field as keyof RegisterFormValues, { type: 'server', message });
          }
        }
        setFormError(error.message);
        return;
      }
      setFormError('Something went wrong while creating your account. Please try again.');
    }
  });

  if (success) {
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-success-50">
          <CheckCircle2 aria-hidden="true" className="size-7 text-success" />
        </span>
        <h1 className="mt-4 text-xl font-bold text-navy">Account created</h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{success.message}</p>
        <p className="mt-4 text-xs text-muted" role="status">
          Taking you to the sign-in page…
        </p>
        <Link
          to="/login"
          className="mt-3 text-sm font-semibold text-navy underline-offset-4 hover:underline"
        >
          Go to sign in now
        </Link>
      </div>
    );
  }

  return (
    <div>
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-navy">
          Create your SmartAttend Pro account
        </h1>
        <p className="mt-1 text-sm text-muted">
          Use your institutional or personal email (e.g. Gmail) to register.
        </p>
      </header>

      {formError && (
        <Alert tone="error" className="mt-5">
          {formError}
        </Alert>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-4">
        <TextField
          label="Full name"
          autoComplete="name"
          placeholder="Enter your full name"
          icon={<User className="size-4" />}
          error={errors.name?.message}
          {...register('name')}
        />

        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@gmail.com or you@rcpit.ac.in"
          icon={<Mail className="size-4" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <div>
          <PasswordInput
            label="Password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            icon={<KeyRound className="size-4" />}
            error={errors.password?.message}
            {...register('password')}
          />

          {!errors.password?.message && strength.score > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex h-1 flex-1 gap-1" aria-hidden="true">
                {[1, 2, 3].map((step) => (
                  <span
                    key={step}
                    className={cn(
                      'h-full flex-1 rounded-full transition-colors',
                      step <= strength.score
                        ? strength.score === 1
                          ? 'bg-danger'
                          : strength.score === 2
                            ? 'bg-warning'
                            : 'bg-success'
                        : 'bg-line',
                    )}
                  />
                ))}
              </div>
              <span className="text-[11px] font-medium text-muted">{strength.label}</span>
            </div>
          )}
        </div>

        <PasswordInput
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          icon={<KeyRound className="size-4" />}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <fieldset>
          <legend className="text-sm font-medium text-ink">Register as</legend>

          <div className="mt-2 grid grid-cols-2 gap-3">
            {ROLE_OPTIONS.map(({ value, label, icon: Icon, note }) => {
              const isSelected = selectedRole === value;
              return (
                <label
                  key={value}
                  className={cn(
                    'flex cursor-pointer flex-col gap-1 rounded-[--radius-field] border p-3 transition-colors',
                    isSelected
                      ? 'border-navy bg-navy-50'
                      : 'border-line-strong bg-surface hover:border-navy-200',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      value={value}
                      className="size-4 accent-[--color-navy]"
                      {...register('role')}
                    />
                    <Icon aria-hidden="true" className="size-4 text-navy" />
                    <span className="text-sm font-semibold text-ink">{label}</span>
                  </span>
                  <span className="pl-6 text-[11px] text-muted">{note}</span>
                </label>
              );
            })}
          </div>

          {errors.role?.message && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {errors.role.message}
            </p>
          )}
        </fieldset>

        {selectedRole === 'STUDENT' && (
          <fieldset className="flex flex-col gap-4 rounded-[--radius-field] border border-line p-4">
            <legend className="px-1 text-sm font-medium text-ink">Student details</legend>

            <div className="grid grid-cols-2 gap-3">
              <TextField label="PRN" placeholder="e.g. 251109003" error={errors.prn?.message} {...register('prn')} />
              <TextField label="Roll number" placeholder="e.g. IT025" error={errors.rollNumber?.message} {...register('rollNumber')} />
            </div>

            <TextField
              label="Mobile number"
              type="tel"
              autoComplete="tel"
              placeholder="10-digit mobile number"
              icon={<Phone className="size-4" />}
              error={errors.mobile?.message}
              {...register('mobile')}
            />

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Department"
                options={options?.departments ?? []}
                placeholder="Select department"
                error={errors.department?.message}
                {...register('department')}
              />
              <Select
                label="Course"
                options={options?.courses ?? []}
                placeholder="Select course"
                error={errors.course?.message}
                {...register('course')}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Year"
                options={options?.years ?? []}
                placeholder="Select year"
                error={errors.year?.message}
                {...register('year')}
              />
              <Select
                label="Division"
                options={options?.divisions ?? []}
                placeholder="Select division"
                error={errors.division?.message}
                {...register('division')}
              />
            </div>
          </fieldset>
        )}

        {selectedRole === 'TEACHER' && (
          <Alert tone="warning">
            Teacher accounts are created in a pending state and must be approved by an
            administrator before the first sign-in.
          </Alert>
        )}

        <Alert tone="info">
          Administrator accounts are not created through public registration. They are provisioned
          directly by the institute.
        </Alert>

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 rounded border-line-strong accent-[--color-navy]"
              {...register('acceptedTerms')}
            />
            <span className="leading-relaxed">
              I confirm the details above are my own and that I will use SmartAttend Pro in line
              with the institute&rsquo;s IT usage policy.
            </span>
          </label>

          {errors.acceptedTerms?.message && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {errors.acceptedTerms.message}
            </p>
          )}
        </div>

        <Button type="submit" isLoading={isSubmitting} loadingLabel="Creating account…" fullWidth>
          Create account
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-navy underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to login
        </Link>
      </p>
    </div>
  );
}
