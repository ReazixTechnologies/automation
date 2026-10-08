import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, list, update, updateStatus } from './faculty-assignments.controller';

export const facultyAssignmentsRouter = Router();

facultyAssignmentsRouter.use(authenticateToken, authorizeRole('ADMIN'));

facultyAssignmentsRouter.get('/', asyncHandler(list));
facultyAssignmentsRouter.post('/', asyncHandler(create));
facultyAssignmentsRouter.put('/:id', asyncHandler(update));
facultyAssignmentsRouter.patch('/:id/status', asyncHandler(updateStatus));
