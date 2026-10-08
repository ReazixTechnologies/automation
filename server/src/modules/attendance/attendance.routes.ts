import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { listRecords, listSessions } from './attendance.controller';

export const attendanceRouter = Router();

// Admin-only, read-only — no session/record can be created yet; that's
// Module 5's live QR workflow. This is the real (currently empty) database
// the admin panel's infrastructure pages read from.
attendanceRouter.use(authenticateToken, authorizeRole('ADMIN'));

attendanceRouter.get('/sessions', asyncHandler(listSessions));
attendanceRouter.get('/records', asyncHandler(listRecords));
