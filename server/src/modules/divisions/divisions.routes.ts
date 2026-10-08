import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, getOne, list, update, updateStatus } from './divisions.controller';

export const divisionsRouter = Router();

divisionsRouter.use(authenticateToken, authorizeRole('ADMIN'));

divisionsRouter.get('/', asyncHandler(list));
divisionsRouter.get('/:id', asyncHandler(getOne));
divisionsRouter.post('/', asyncHandler(create));
divisionsRouter.put('/:id', asyncHandler(update));
divisionsRouter.patch('/:id/status', asyncHandler(updateStatus));
