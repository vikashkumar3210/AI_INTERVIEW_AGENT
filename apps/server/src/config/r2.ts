import { S3Client } from '@aws-sdk/client-s3';
import { envs } from './envs';
import { logger } from './logger';

let s3Client: S3Client | null = null;

export const getR2Client = (): S3Client | null => {
  if (envs.NODE_ENV === 'test') {
    return null;
  }

  if (!envs.R2_ACCESS_KEY_ID || !envs.R2_SECRET_ACCESS_KEY || !envs.R2_ENDPOINT) {
    logger.warn('⚠️ Cloudflare R2 environment variables are not fully configured. File uploads will default to local mock storage.');
    return null;
  }

  if (!s3Client) {
    s3Client = new S3Client({
      region: 'auto',
      endpoint: envs.R2_ENDPOINT,
      credentials: {
        accessKeyId: envs.R2_ACCESS_KEY_ID,
        secretAccessKey: envs.R2_SECRET_ACCESS_KEY,
      },
    });
    logger.info('☁️ Cloudflare R2 client initialized successfully.');
  }

  return s3Client;
};
