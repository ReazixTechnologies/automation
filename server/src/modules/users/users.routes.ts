import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { getOne, list, resetPassword, updateStatus } from './users.controller';

export const usersRouter = Router();

// Admin-only — this manages every account in the system, including other admins.
usersRouter.use(authenticateToken, authorizeRole('ADMIN'));

usersRouter.get('/', asyncHandler(list));
usersRouter.get('/:id', asyncHandler(getOne));
usersRouter.patch('/:id/status', asyncHandler(updateStatus));
usersRouter.post('/:id/reset-password', asyncHandler(resetPassword));
