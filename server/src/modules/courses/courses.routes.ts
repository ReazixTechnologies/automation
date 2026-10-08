import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, getOne, list, listAll, update, updateStatus } from './courses.controller';

export const coursesRouter = Router();

coursesRouter.use(authenticateToken, authorizeRole('ADMIN'));

coursesRouter.get('/all', asyncHandler(listAll));
coursesRouter.get('/', asyncHandler(list));
coursesRouter.get('/:id', asyncHandler(getOne));
coursesRouter.post('/', asyncHandler(create));
coursesRouter.put('/:id', asyncHandler(update));
coursesRouter.patch('/:id/status', asyncHandler(updateStatus));
