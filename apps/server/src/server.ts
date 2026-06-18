import http from 'http';
import { app } from './app';
import { envs } from './config/envs';
import { connectDB, disconnectDB } from './config/db';
import { getRedisClient, closeRedis } from './config/redis';
import { logger } from './config/logger';
import { initSocket } from './sockets/socket';
import { initResumeWorker } from './jobs/resume-worker';
import { initReportWorker } from './jobs/report-worker';

let server: http.Server;

const startServer = async () => {
  try {
    // 1. Connect MongoDB
    await connectDB();

    // 2. Initialize Redis
    getRedisClient();

    // 3. Create HTTP Server
    server = http.createServer(app);

    // 4. Initialize Sockets
    initSocket(server);

    // 5. Initialize BullMQ Workers
    let resumeWorker: any;
    let reportWorker: any;
    if (envs.NODE_ENV !== 'test') {
      resumeWorker = initResumeWorker();
      reportWorker = initReportWorker();
    }

    server.listen(envs.PORT, () => {
      logger.info(`🚀 Server running in [${envs.NODE_ENV}] mode on port ${envs.PORT}`);
    });

    // 6. Set up Graceful Shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.warn(`⚠️ ${signal} signal received. Starting graceful shutdown...`);

      // Close workers
      try {
        if (resumeWorker) await resumeWorker.close();
        if (reportWorker) await reportWorker.close();
        logger.info('🛑 Workers closed.');
      } catch (err) {
        logger.error(err, '❌ Error closing workers during shutdown:');
      }

      if (server) {
        server.close(async () => {
          logger.info('🛑 HTTP server closed.');
          try {
            await disconnectDB();
            await closeRedis();
            logger.info('👋 Graceful shutdown complete.');
            process.exit(0);
          } catch (err) {
            logger.error(err, '❌ Error during database close:');
            process.exit(1);
          }
        });
      } else {
        process.exit(0);
      }
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    logger.error(error, '❌ Failed to start server:');
    process.exit(1);
  }
};

startServer();
