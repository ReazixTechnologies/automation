import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, getOne, getOptions, list, update, updateStatus } from './faculty.controller';

export const facultyRouter = Router();

// Admin-only — no partial access for Teacher or Student (spec §30).
facultyRouter.use(authenticateToken, authorizeRole('ADMIN'));

facultyRouter.get('/options', asyncHandler(getOptions));
facultyRouter.get('/', asyncHandler(list));
facultyRouter.get('/:id', asyncHandler(getOne));
facultyRouter.post('/', asyncHandler(create));
facultyRouter.put('/:id', asyncHandler(update));
facultyRouter.patch('/:id/status', asyncHandler(updateStatus));
