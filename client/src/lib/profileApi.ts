import { api } from '@/lib/api';
import type { AuthUser } from '@/types/auth';

export interface UpdateProfileValues {
  name: string;
}

export interface ChangePasswordValues {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export const profileApi = {
  updateProfile: (values: UpdateProfileValues) =>
    api.patch<{ user: AuthUser; message: string }>('/auth/profile', values),
  changePassword: (values: ChangePasswordValues) =>
    api.post<{ message: string }>('/auth/change-password', values),
};
