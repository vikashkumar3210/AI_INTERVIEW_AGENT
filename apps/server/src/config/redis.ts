import Redis from 'ioredis';
import { envs } from './envs';
import { logger } from './logger';

let redisClient: Redis | null = null;

export const getRedisClient = (): Redis => {
  if (!redisClient) {
    redisClient = new Redis(envs.REDIS_URL, {
      maxRetriesPerRequest: null, // Critical requirement for BullMQ
    });

    redisClient.on('connect', () => {
      logger.info('🚀 Connected to Redis successfully.');
    });

    redisClient.on('error', (err) => {
      logger.error(`❌ Redis connection error: ${err.message}`);
    });
  }
  return redisClient;
};

export const closeRedis = async (): Promise<void> => {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
    logger.info('🚀 Redis connection closed.');
  }
};
