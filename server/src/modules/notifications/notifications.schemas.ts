import { NotificationType } from '@prisma/client';
import { z } from 'zod';

export const listNotificationsQuerySchema = z.object({
  status: z.enum(['all', 'unread']).default('all'),
  type: z.nativeEnum(NotificationType).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const updatePreferencesSchema = z
  .object({
    attendanceConfirmations: z.boolean(),
    lowAttendanceWarnings: z.boolean(),
    sessionUpdates: z.boolean(),
    timetableChanges: z.boolean(),
    academicUpdates: z.boolean(),
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update.' });
