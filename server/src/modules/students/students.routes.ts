import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, getOne, getOptions, getStats, list, update, updateStatus } from './students.controller';

export const studentsRouter = Router();

// Every route below requires a signed-in ADMIN. There is no partial access
// for Teacher or Student here — Module 7/8 will give those roles their own,
// narrower endpoints rather than reusing this admin-only router.
studentsRouter.use(authenticateToken, authorizeRole('ADMIN'));

studentsRouter.get('/options', asyncHandler(getOptions));
studentsRouter.get('/stats', asyncHandler(getStats));
studentsRouter.get('/', asyncHandler(list));
studentsRouter.get('/:id', asyncHandler(getOne));
studentsRouter.post('/', asyncHandler(create));
studentsRouter.put('/:id', asyncHandler(update));
studentsRouter.patch('/:id/status', asyncHandler(updateStatus));
