import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, getOne, list, listAll, update, updateStatus } from './subjects.controller';

export const subjectsRouter = Router();

subjectsRouter.use(authenticateToken, authorizeRole('ADMIN'));

subjectsRouter.get('/all', asyncHandler(listAll));
subjectsRouter.get('/', asyncHandler(list));
subjectsRouter.get('/:id', asyncHandler(getOne));
subjectsRouter.post('/', asyncHandler(create));
subjectsRouter.put('/:id', asyncHandler(update));
subjectsRouter.patch('/:id/status', asyncHandler(updateStatus));
