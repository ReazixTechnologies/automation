import { AcademicYear, DayOfWeek, RecordStatus } from '@prisma/client';
import { z } from 'zod';

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const departmentIdSchema = z.string({ required_error: 'Please select a department.' }).min(1, 'Please select a department.');
const courseIdSchema = z.string({ required_error: 'Please select a course.' }).min(1, 'Please select a course.');
const yearOfStudySchema = z.nativeEnum(AcademicYear, { errorMap: () => ({ message: 'Please select a year.' }) });
const semesterSchema = z.coerce.number().int().min(1, 'Semester must be between 1 and 8.').max(8, 'Semester must be between 1 and 8.');
const divisionIdSchema = z.string().trim().optional().or(z.literal(''));
const subjectIdSchema = z.string({ required_error: 'Please select a subject.' }).min(1, 'Please select a subject.');
const teacherIdSchema = z.string().trim().optional().or(z.literal(''));
const academicSessionIdSchema = z
  .string({ required_error: 'Please select an academic year.' })
  .min(1, 'Please select an academic year.');
const dayOfWeekSchema = z.nativeEnum(DayOfWeek, { errorMap: () => ({ message: 'Please select a day.' }) });
const timeSchema = z.string({ required_error: 'Time is required.' }).regex(TIME_REGEX, 'Use 24-hour HH:mm format.');
const classroomSchema = z.string().trim().max(50, 'Classroom must be 50 characters or fewer.').optional().or(z.literal(''));
const statusSchema = z.nativeEnum(RecordStatus, { errorMap: () => ({ message: 'Please select a status.' }) });

const baseTimetableSchema = z.object({
  departmentId: departmentIdSchema,
  courseId: courseIdSchema,
  yearOfStudy: yearOfStudySchema,
  semester: semesterSchema,
  divisionId: divisionIdSchema,
  subjectId: subjectIdSchema,
  teacherId: teacherIdSchema,
  academicSessionId: academicSessionIdSchema,
  dayOfWeek: dayOfWeekSchema,
  startTime: timeSchema,
  endTime: timeSchema,
  classroom: classroomSchema,
  status: statusSchema.default('ACTIVE'),
});

/** Shared by create/update: rejects an end time at or before the start time (spec §17). */
function withTimeOrderCheck<T extends typeof baseTimetableSchema>(schema: T) {
  return schema.refine((value) => value.endTime > value.startTime, {
    message: 'End time must be after start time.',
    path: ['endTime'],
  });
}

export const createTimetableSchema = withTimeOrderCheck(baseTimetableSchema);
export const updateTimetableSchema = withTimeOrderCheck(baseTimetableSchema);

export const updateTimetableStatusSchema = z.object({ status: statusSchema });

const sortableDays = Object.values(DayOfWeek) as [string, ...string[]];

export const listTimetableQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  academicSessionId: z.string().trim().optional(),
  departmentId: z.string().trim().optional(),
  courseId: z.string().trim().optional(),
  yearOfStudy: yearOfStudySchema.optional(),
  semester: z.coerce.number().int().min(1).max(8).optional(),
  divisionId: z.string().trim().optional(),
  subjectId: z.string().trim().optional(),
  teacherId: z.string().trim().optional(),
  day: z.enum(sortableDays as [DayOfWeek, ...DayOfWeek[]]).optional(),
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export type CreateTimetableInput = z.infer<typeof createTimetableSchema>;
export type UpdateTimetableInput = z.infer<typeof updateTimetableSchema>;
export type UpdateTimetableStatusInput = z.infer<typeof updateTimetableStatusSchema>;
export type ListTimetableQuery = z.infer<typeof listTimetableQuerySchema>;
