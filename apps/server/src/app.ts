import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { envs } from './config/envs';
import { loggerMiddleware } from './middleware/logger-middleware';
import { errorHandler } from './middleware/error-handler';
import authRoutes from './modules/auth/auth.routes';
import candidateRoutes from './modules/candidates/candidate.routes';
import recruiterRoutes from './modules/recruiters/recruiter.routes';
import resumeRoutes from './modules/resumes/resume.routes';
import interviewRoutes from './modules/interviews/interview.routes';
import reportRoutes from './modules/reports/report.routes';
import { getRedisClient } from './config/redis';
import mongoose from 'mongoose';
import path from 'path';

const app = express();

// Security Middlewares
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(helmet());
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request Tracker Logger
app.use(loggerMiddleware);

// Local mock uploads static server
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health Check Endpoint (Includes check for Mongo & Redis)
app.get('/health', async (req, res) => {
  const mongoConnected = mongoose.connection.readyState === 1;
  let redisConnected = false;
  try {
    const redis = getRedisClient();
    const ping = await redis.ping();
    redisConnected = ping === 'PONG';
  } catch (err) {
    // Redis is down
  }

  const status = mongoConnected && redisConnected ? 'UP' : 'DEGRADED';
  const statusCode = status === 'UP' ? 200 : 503;

  res.status(statusCode).json({
    status,
    timestamp: new Date().toISOString(),
    services: {
      database: mongoConnected ? 'UP' : 'DOWN',
      cache: redisConnected ? 'UP' : 'DOWN',
    },
  });
});

// Mounting Router Modules
app.use(`${envs.API_PREFIX}/auth`, authRoutes);
app.use(`${envs.API_PREFIX}/candidates`, candidateRoutes);
app.use(`${envs.API_PREFIX}/recruiters`, recruiterRoutes);
app.use(`${envs.API_PREFIX}/resumes`, resumeRoutes);
app.use(`${envs.API_PREFIX}/interviews`, interviewRoutes);
app.use(`${envs.API_PREFIX}/reports`, reportRoutes);

// Global Error Handler Middleware
app.use(errorHandler);

export { app };
export default app;
