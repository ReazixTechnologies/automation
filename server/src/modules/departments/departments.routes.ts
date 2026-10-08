import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, getOne, list, listAll, update, updateStatus } from './departments.controller';

export const departmentsRouter = Router();

// Admin-only, same as every other Module 3 management router — see spec §30.
departmentsRouter.use(authenticateToken, authorizeRole('ADMIN'));

departmentsRouter.get('/all', asyncHandler(listAll));
departmentsRouter.get('/', asyncHandler(list));
departmentsRouter.get('/:id', asyncHandler(getOne));
departmentsRouter.post('/', asyncHandler(create));
departmentsRouter.put('/:id', asyncHandler(update));
departmentsRouter.patch('/:id/status', asyncHandler(updateStatus));
