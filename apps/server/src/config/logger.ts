import pino from 'pino';
import { envs } from './envs';

const transport =
  envs.NODE_ENV === 'development'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          ignore: 'pid,hostname',
          translateTime: 'yyyy-mm-dd HH:MM:ss.l o',
        },
      }
    : undefined;

export const logger = pino({
  level: envs.NODE_ENV === 'test' ? 'error' : envs.NODE_ENV === 'development' ? 'debug' : 'info',
  transport,
});
