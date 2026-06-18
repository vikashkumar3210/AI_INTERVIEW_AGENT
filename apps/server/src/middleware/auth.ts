import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, isTokenBlacklisted } from '../utils/token';
import { ApiError } from '../utils/api-error';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    role: 'candidate' | 'recruiter' | 'admin';
  };
}

export const requireAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Access token is missing or invalid.');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw ApiError.unauthorized('Access token is missing.');
    }

    // Check if token is blacklisted in Redis
    const blacklisted = await isTokenBlacklisted(token);
    if (blacklisted) {
      throw ApiError.unauthorized('Token is no longer valid. Please log in again.');
    }

    try {
      const decoded = verifyAccessToken(token);
      req.user = decoded;
      next();
    } catch (jwtError) {
      throw ApiError.unauthorized('Token verification failed or token expired.');
    }
  } catch (error) {
    next(error);
  }
};

export const requireRoles = (allowedRoles: Array<'candidate' | 'recruiter' | 'admin'>) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action.'));
    }

    next();
  };
};
