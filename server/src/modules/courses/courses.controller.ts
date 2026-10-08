import type { Request, Response } from 'express';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import {
  createCourseSchema,
  listCoursesQuerySchema,
  updateCourseSchema,
  updateCourseStatusSchema,
} from './courses.schemas';
import {
  createCourse,
  getCourseById,
  listAllActiveCourses,
  listCourses,
  updateCourse,
  updateCourseStatus,
} from './courses.service';

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listCoursesQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listCourses(parsed.data);
  res.status(200).json(result);
}

export async function listAll(_req: Request, res: Response): Promise<void> {
  const courses = await listAllActiveCourses();
  res.status(200).json({ courses });
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const course = await getCourseById(requireParam(req, 'id'));
  res.status(200).json({ course });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createCourseSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const course = await createCourse(parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'COURSE_CREATED',
    entityType: 'AcademicCourse',
    entityId: course.id,
    description: `Created course ${course.name} (${course.code}).`,
  });
  res.status(201).json({ course, message: 'Course created successfully.' });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateCourseSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const course = await updateCourse(requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'COURSE_UPDATED',
    entityType: 'AcademicCourse',
    entityId: course.id,
    description: `Updated course ${course.name} (${course.code}).`,
  });
  res.status(200).json({ course, message: 'Course updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateCourseStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const course = await updateCourseStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.status === 'ACTIVE';
  const message = isActive ? 'Course reactivated successfully.' : 'Course deactivated successfully.';
  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'COURSE_ACTIVATED' : 'COURSE_DEACTIVATED',
    entityType: 'AcademicCourse',
    entityId: course.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} course ${course.name}.`,
  });
  res.status(200).json({ course, message });
}
