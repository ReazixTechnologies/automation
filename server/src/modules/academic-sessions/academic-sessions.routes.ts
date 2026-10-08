import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { activate, create, getOne, list, listAll, update, updateStatus } from './academic-sessions.controller';

export const academicSessionsRouter = Router();

academicSessionsRouter.use(authenticateToken, authorizeRole('ADMIN'));

academicSessionsRouter.get('/all', asyncHandler(listAll));
academicSessionsRouter.get('/', asyncHandler(list));
academicSessionsRouter.get('/:id', asyncHandler(getOne));
academicSessionsRouter.post('/', asyncHandler(create));
academicSessionsRouter.put('/:id', asyncHandler(update));
academicSessionsRouter.patch('/:id/status', asyncHandler(updateStatus));
academicSessionsRouter.patch('/:id/activate', asyncHandler(activate));
