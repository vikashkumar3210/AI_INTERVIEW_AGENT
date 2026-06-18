import { Router } from 'express';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UserRepository, RefreshTokenRepository } from './auth.repository';
import { validate } from '../../middleware/validator';
import { rateLimiter } from '../../middleware/rate-limiter';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailQuerySchema,
} from './auth.schema';

const router = Router();

// Instantiate Dependency Inversion Layer
const userRepository = new UserRepository();
const refreshTokenRepository = new RefreshTokenRepository();
const authService = new AuthService(userRepository, refreshTokenRepository);
const authController = new AuthController(authService);

// 100 requests per 15 minutes for standard auth, tighter limits on sensitive paths
const authLimiter = rateLimiter(100, 900); // 15m window
const loginLimiter = rateLimiter(10, 60);  // 10 login attempts per minute
const resetLimiter = rateLimiter(5, 300);  // 5 password reset requests per 5 minutes

router.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  authController.register
);

router.post(
  '/login',
  loginLimiter,
  validate({ body: loginSchema }),
  authController.login
);

router.post(
  '/refresh',
  authLimiter,
  authController.refresh
);

router.post(
  '/logout',
  authController.logout
);

router.get(
  '/verify-email',
  authLimiter,
  validate({ query: verifyEmailQuerySchema }),
  authController.verifyEmail
);

router.post(
  '/forgot-password',
  resetLimiter,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword
);

router.post(
  '/reset-password',
  resetLimiter,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword
);

export default router;
