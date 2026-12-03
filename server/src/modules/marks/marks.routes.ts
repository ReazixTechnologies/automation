import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import { create, getOne, list, mine, options, publish, putMarks, remove, update } from './marks.controller';

export const marksRouter = Router();

// Ownership (a teacher's own assessment, a student's own marks) is enforced
// again in the service from `req.user`, never from an id in the request.
marksRouter.use(authenticateToken);

// Student — their own published marks. Registered before "/:id" routes.
marksRouter.get('/me', authorizeRole('STUDENT'), asyncHandler(mine));

// Teacher (own assessments, own subjects) or Admin (everything).
marksRouter.get('/options', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(options));
marksRouter.get('/assessments', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(list));
marksRouter.post('/assessments', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(create));
marksRouter.get('/assessments/:id', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(getOne));
marksRouter.put('/assessments/:id', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(update));
marksRouter.put('/assessments/:id/marks', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(putMarks));
marksRouter.post('/assessments/:id/publish', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(publish));
marksRouter.delete('/assessments/:id', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(remove));
