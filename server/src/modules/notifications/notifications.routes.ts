import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken } from '../../middleware/authenticate';
import { count, list, preferences, readAll, readOne, savePreferences } from './notifications.controller';

export const notificationsRouter = Router();

// Any signed-in role, but always and only their own notifications.
notificationsRouter.use(authenticateToken);

notificationsRouter.get('/', asyncHandler(list));
notificationsRouter.get('/unread-count', asyncHandler(count));
notificationsRouter.patch('/read-all', asyncHandler(readAll));
notificationsRouter.patch('/:id/read', asyncHandler(readOne));
notificationsRouter.get('/preferences', asyncHandler(preferences));
notificationsRouter.patch('/preferences', asyncHandler(savePreferences));
