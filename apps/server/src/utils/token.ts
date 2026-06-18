import jwt from 'jsonwebtoken';
import { envs } from '../config/envs';
import { getRedisClient } from '../config/redis';

export interface TokenPayload {
  userId: string;
  role: 'candidate' | 'recruiter' | 'admin';
}

export const generateAccessToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, envs.JWT_ACCESS_SECRET, {
    expiresIn: envs.JWT_ACCESS_EXPIRES_IN as any,
  });
};

export const generateRefreshToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, envs.JWT_REFRESH_SECRET, {
    expiresIn: envs.JWT_REFRESH_EXPIRES_IN as any,
  });
};

export const verifyAccessToken = (token: string): TokenPayload => {
  return jwt.verify(token, envs.JWT_ACCESS_SECRET) as TokenPayload;
};

export const verifyRefreshToken = (token: string): TokenPayload => {
  return jwt.verify(token, envs.JWT_REFRESH_SECRET) as TokenPayload;
};

export const blacklistToken = async (token: string): Promise<void> => {
  try {
    const decoded = jwt.decode(token) as jwt.JwtPayload;
    if (!decoded || !decoded.exp) return;

    const remainingTime = decoded.exp - Math.floor(Date.now() / 1000);
    if (remainingTime > 0) {
      const redis = getRedisClient();
      await redis.set(`blacklist:${token}`, '1', 'EX', remainingTime);
    }
  } catch (error) {
    // If decoding or blacklisting fails (e.g. malformed token), do nothing
  }
};

export const isTokenBlacklisted = async (token: string): Promise<boolean> => {
  try {
    const redis = getRedisClient();
    const result = await redis.get(`blacklist:${token}`);
    return result === '1';
  } catch (error) {
    // Fail secure or log warning
    return false;
  }
};
