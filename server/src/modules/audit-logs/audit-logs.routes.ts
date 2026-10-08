import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { getActions, list } from './audit-logs.controller';

export const auditLogsRouter = Router();

// Admin-only, read-only — logs are written internally via recordAuditLog(), never through this router.
auditLogsRouter.use(authenticateToken, authorizeRole('ADMIN'));

auditLogsRouter.get('/actions', asyncHandler(getActions));
auditLogsRouter.get('/', asyncHandler(list));
