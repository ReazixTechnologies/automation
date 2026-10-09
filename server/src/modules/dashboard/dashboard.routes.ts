import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { getOverview, getRecentActivity, getStats } from './dashboard.controller';

export const dashboardRouter = Router();

dashboardRouter.use(authenticateToken, authorizeRole('ADMIN'));

dashboardRouter.get('/stats', asyncHandler(getStats));
dashboardRouter.get('/recent-activity', asyncHandler(getRecentActivity));
dashboardRouter.get('/overview', asyncHandler(getOverview));
