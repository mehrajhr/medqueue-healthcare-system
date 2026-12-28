import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as controller from './auth.controller';
import { authGuard } from '../../middlewares/authGuard';
import { validateRequest } from '../../middlewares/validateRequest';
import { loginSchema, registerSchema } from './auth.validation';

const router = Router();
const signInLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Too many sign-in attempts. Try again later.' } });
router.post('/register', signInLimit, validateRequest(registerSchema), controller.register);
router.post('/login', signInLimit, validateRequest(loginSchema), controller.login);
router.get('/me', authGuard, controller.me);
router.post('/logout', authGuard, controller.logout);
export default router;
