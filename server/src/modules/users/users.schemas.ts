import { Role } from '@prisma/client';
import { z } from 'zod';

const roleSchema = z.nativeEnum(Role, { errorMap: () => ({ message: 'Please select a role.' }) });

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  role: roleSchema.optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  sortBy: z.enum(['name', 'email', 'createdAt']).default('name'),
  sortDir: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'Status is required.' }),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
