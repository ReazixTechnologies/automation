import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { approve, count, list, reject } from './registrations.controller';

export const registrationsRouter = Router();

registrationsRouter.use(authenticateToken, authorizeRole('ADMIN'));

registrationsRouter.get('/', asyncHandler(list));
registrationsRouter.get('/count', asyncHandler(count));
registrationsRouter.post('/:id/approve', asyncHandler(approve));
registrationsRouter.post('/:id/reject', asyncHandler(reject));
