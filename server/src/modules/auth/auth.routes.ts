import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken } from '../../middleware/authenticate';
import { authRateLimit } from '../../middleware/rateLimit';
import { changePassword, login, logout, me, register, updateProfile } from './auth.controller';

export const authRouter = Router();

authRouter.post('/register', authRateLimit, asyncHandler(register));
authRouter.post('/login', authRateLimit, asyncHandler(login));
authRouter.post('/logout', asyncHandler(logout));
authRouter.get('/me', authenticateToken, asyncHandler(me));
authRouter.patch('/profile', authenticateToken, asyncHandler(updateProfile));
authRouter.post('/change-password', authenticateToken, asyncHandler(changePassword));
