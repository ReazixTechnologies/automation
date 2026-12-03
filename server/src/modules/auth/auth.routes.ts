import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken } from '../../middleware/authenticate';
import { authRateLimit } from '../../middleware/rateLimit';
import { buildStudentOptions } from '../students/students.options';
import { changePassword, login, logout, me, register, updateProfile } from './auth.controller';

export const authRouter = Router();

authRouter.post('/register', authRateLimit, asyncHandler(register));
// Public: the department/course/year/division lists the registration form needs.
authRouter.get('/register-options', (_req, res) => {
  const { departments, courses, years, divisions } = buildStudentOptions();
  res.status(200).json({ departments, courses, years, divisions });
});
authRouter.post('/login', authRateLimit, asyncHandler(login));
authRouter.post('/logout', asyncHandler(logout));
authRouter.get('/me', authenticateToken, asyncHandler(me));
authRouter.patch('/profile', authenticateToken, asyncHandler(updateProfile));
authRouter.post('/change-password', authenticateToken, asyncHandler(changePassword));
