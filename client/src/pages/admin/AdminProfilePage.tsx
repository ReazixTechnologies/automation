import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, UserCircle } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiRequestError } from '@/lib/api';
import { profileApi, type ChangePasswordValues, type UpdateProfileValues } from '@/lib/profileApi';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters.'),
    confirmNewPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((values) => values.newPassword === values.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'Passwords do not match.',
  });

export default function AdminProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const profileForm = useForm<UpdateProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? '' },
  });

  const passwordForm = useForm<ChangePasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmNewPassword: '' },
  });

  const onProfileSubmit = profileForm.handleSubmit(async (values) => {
    setProfileError(null);
    try {
      const result = await profileApi.updateProfile(values);
      await refreshUser();
      showToast(result.message, 'success');
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          profileForm.setError(field as keyof UpdateProfileValues, { type: 'server', message });
        }
        setProfileError(error.message);
        return;
      }
      setProfileError('Something went wrong. Please try again.');
    }
  });

  const onPasswordSubmit = passwordForm.handleSubmit(async (values) => {
    setPasswordError(null);
    try {
      const result = await profileApi.changePassword(values);
      showToast(result.message, 'success');
      passwordForm.reset({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          passwordForm.setError(field as keyof ChangePasswordValues, { type: 'server', message });
        }
        setPasswordError(error.message);
        return;
      }
      setPasswordError('Something went wrong. Please try again.');
    }
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Admin Profile</h1>
        <p className="mt-1 text-sm text-muted">Manage your account details and password.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-[--radius-card] border border-line bg-surface p-5">
          <div className="flex items-center gap-3 border-b border-line pb-4">
            <span className="flex size-11 items-center justify-center rounded-full bg-navy-50 text-navy">
              <UserCircle aria-hidden="true" className="size-6" />
            </span>
            <div>
              <p className="font-semibold text-ink">{user?.name}</p>
              <p className="text-sm text-muted">{user?.email}</p>
            </div>
          </div>

          <form onSubmit={onProfileSubmit} noValidate className="mt-4 flex flex-col gap-4">
            {profileError && <Alert tone="error">{profileError}</Alert>}
            <TextField label="Full Name" error={profileForm.formState.errors.name?.message} {...profileForm.register('name')} />
            <TextField label="Email" value={user?.email ?? ''} disabled hint="Email cannot be changed." />
            <div className="flex justify-end">
              <Button type="submit" isLoading={profileForm.formState.isSubmitting} loadingLabel="Saving…">
                Save Changes
              </Button>
            </div>
          </form>
        </div>

        <div className="rounded-[--radius-card] border border-line bg-surface p-5">
          <div className="flex items-center gap-3 border-b border-line pb-4">
            <span className="flex size-11 items-center justify-center rounded-full bg-navy-50 text-navy">
              <KeyRound aria-hidden="true" className="size-6" />
            </span>
            <div>
              <p className="font-semibold text-ink">Change Password</p>
              <p className="text-sm text-muted">Update your account password.</p>
            </div>
          </div>

          <form onSubmit={onPasswordSubmit} noValidate className="mt-4 flex flex-col gap-4">
            {passwordError && <Alert tone="error">{passwordError}</Alert>}
            <TextField
              label="Current Password"
              type="password"
              error={passwordForm.formState.errors.currentPassword?.message}
              {...passwordForm.register('currentPassword')}
            />
            <TextField
              label="New Password"
              type="password"
              error={passwordForm.formState.errors.newPassword?.message}
              {...passwordForm.register('newPassword')}
            />
            <TextField
              label="Confirm New Password"
              type="password"
              error={passwordForm.formState.errors.confirmNewPassword?.message}
              {...passwordForm.register('confirmNewPassword')}
            />
            <div className="flex justify-end">
              <Button type="submit" isLoading={passwordForm.formState.isSubmitting} loadingLabel="Updating…">
                Update Password
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
