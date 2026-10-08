import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, getOne, list, update, updateStatus } from './timetable.controller';

export const timetableRouter = Router();

// Every route requires a signed-in user (spec §36), but unlike Module 3's
// admin-only routers, GET here is open to all three roles — the service
// layer scopes what each role actually sees (ADMIN: everything the filters
// ask for; TEACHER: only their own; STUDENT: only their resolvable group).
timetableRouter.use(authenticateToken);

timetableRouter.get('/', asyncHandler(list));
timetableRouter.get('/:id', asyncHandler(getOne));

timetableRouter.post('/', authorizeRole('ADMIN'), asyncHandler(create));
timetableRouter.put('/:id', authorizeRole('ADMIN'), asyncHandler(update));
timetableRouter.patch('/:id/status', authorizeRole('ADMIN'), asyncHandler(updateStatus));
