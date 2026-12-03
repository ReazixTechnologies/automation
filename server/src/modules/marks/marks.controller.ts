import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import {
  createAssessmentSchema,
  listAssessmentsQuerySchema,
  publishSchema,
  saveMarksSchema,
  updateAssessmentSchema,
} from './marks.schemas';
import {
  createAssessment,
  deleteAssessment,
  getAssessment,
  getMarksOptions,
  getMyMarks,
  listAssessments,
  saveMarks,
  setPublished,
  updateAssessment,
} from './marks.service';

function requireUser(req: Request) {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
}

export async function options(req: Request, res: Response): Promise<void> {
  res.status(200).json(await getMarksOptions(requireUser(req)));
}

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listAssessmentsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  res.status(200).json(await listAssessments(requireUser(req), parsed.data));
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createAssessmentSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  const user = requireUser(req);
  const assessment = await createAssessment(user, parsed.data);
  await recordAuditLog({
    user,
    action: 'ASSESSMENT_CREATED',
    entityType: 'Assessment',
    entityId: assessment.id,
    description: `Created ${assessment.title} for ${assessment.subject.name} (${assessment.yearLabel}, ${assessment.divisionLabel}).`,
  });
  res.status(201).json({ assessment, message: 'Assessment created.' });
}

export async function getOne(req: Request, res: Response): Promise<void> {
  res.status(200).json(await getAssessment(requireUser(req), requireParam(req, 'id')));
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateAssessmentSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  const user = requireUser(req);
  const assessment = await updateAssessment(user, requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user,
    action: 'ASSESSMENT_UPDATED',
    entityType: 'Assessment',
    entityId: assessment.id,
    description: `Updated ${assessment.title} for ${assessment.subject.name}.`,
  });
  res.status(200).json({ assessment, message: 'Assessment updated.' });
}

export async function putMarks(req: Request, res: Response): Promise<void> {
  const parsed = saveMarksSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  const user = requireUser(req);
  const id = requireParam(req, 'id');
  const result = await saveMarks(user, id, parsed.data);
  await recordAuditLog({
    user,
    action: 'MARKS_SAVED',
    entityType: 'Assessment',
    entityId: id,
    description: `Saved ${result.saved} mark(s) for ${result.assessment.title} — ${result.assessment.subject.name}.`,
  });
  res.status(200).json({ saved: result.saved, cleared: result.cleared, message: 'Marks saved.' });
}

export async function publish(req: Request, res: Response): Promise<void> {
  const parsed = publishSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  const user = requireUser(req);
  const assessment = await setPublished(user, requireParam(req, 'id'), parsed.data.published);
  await recordAuditLog({
    user,
    action: parsed.data.published ? 'MARKS_PUBLISHED' : 'MARKS_UNPUBLISHED',
    entityType: 'Assessment',
    entityId: assessment.id,
    description: `${parsed.data.published ? 'Published' : 'Unpublished'} marks for ${assessment.title} — ${assessment.subject.name}.`,
  });
  res.status(200).json({
    assessment,
    message: parsed.data.published ? 'Marks published to students.' : 'Marks hidden from students.',
  });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const user = requireUser(req);
  const assessment = await deleteAssessment(user, requireParam(req, 'id'));
  await recordAuditLog({
    user,
    action: 'ASSESSMENT_DELETED',
    entityType: 'Assessment',
    entityId: assessment.id,
    description: `Deleted ${assessment.title} for ${assessment.subject.name} and its marks.`,
  });
  res.status(200).json({ message: 'Assessment deleted.' });
}

export async function mine(req: Request, res: Response): Promise<void> {
  res.status(200).json(await getMyMarks(requireUser(req)));
}
