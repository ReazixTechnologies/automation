import { AttendanceSessionStatus, AttendanceStatus } from '@prisma/client';
import { z } from 'zod';

export const listAttendanceSessionsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  subjectId: z.string().trim().optional(),
  teacherId: z.string().trim().optional(),
  divisionId: z.string().trim().optional(),
  date: z.string().trim().optional(),
  status: z.nativeEnum(AttendanceSessionStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const listAttendanceRecordsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  studentId: z.string().trim().optional(),
  subjectId: z.string().trim().optional(),
  teacherId: z.string().trim().optional(),
  date: z.string().trim().optional(),
  status: z.nativeEnum(AttendanceStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListAttendanceSessionsQuery = z.infer<typeof listAttendanceSessionsQuerySchema>;
export type ListAttendanceRecordsQuery = z.infer<typeof listAttendanceRecordsQuerySchema>;
