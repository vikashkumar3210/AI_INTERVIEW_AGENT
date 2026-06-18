import pinoHttp from 'pino-http';
import pino from 'pino';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../config/logger';

export const loggerMiddleware = pinoHttp({
  logger,
  genReqId: (req) => req.headers['x-request-id'] || uuidv4(),
  customSuccessMessage: (req, res, time) => {
    return `✅ ${req.method} ${req.url} ${res.statusCode} - ${time}ms`;
  },
  customErrorMessage: (req, res, err) => {
    return `❌ ${req.method} ${req.url} ${res.statusCode} failed - ${err.message}`;
  },
  serializers: {
    req: (req) => ({
      id: req.id,
      method: req.method,
      url: req.url,
      ip: req.headers['x-forwarded-for'] || (req.socket ? req.socket.remoteAddress : undefined) || 'unknown',
    }),
    res: (res) => ({
      statusCode: res.statusCode,
    }),
    err: pino.stdSerializers.err,
  },
});
