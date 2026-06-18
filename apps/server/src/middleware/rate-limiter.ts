import { Request, Response, NextFunction } from 'express';
import { getRedisClient } from '../config/redis';
import { ApiError } from '../utils/api-error';
import { logger } from '../config/logger';

export const rateLimiter = (limit: number, windowSeconds: number) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (process.env.NODE_ENV === 'test') {
      return next();
    }

    try {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `ratelimit:${ip}:${req.originalUrl}`;
      const redis = getRedisClient();

      const current = await redis.incr(key);
      if (current === 1) {
        await redis.expire(key, windowSeconds);
      }

      if (current > limit) {
        return next(ApiError.tooManyRequests(`Rate limit exceeded. Maximum ${limit} requests per ${windowSeconds}s allowed.`));
      }

      res.setHeader('X-RateLimit-Limit', limit);
      res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - current));

      next();
    } catch (error) {
      logger.warn(error, '⚠️ Rate limiter failed to process in Redis. Failing open.');
      next();
    }
  };
};
export default rateLimiter;
