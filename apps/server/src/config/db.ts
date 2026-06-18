import mongoose from 'mongoose';
import { envs } from './envs';
import { logger } from './logger';

export const connectDB = async (): Promise<void> => {
  try {
    mongoose.connection.on('connected', () => {
      logger.info('💾 Connected to MongoDB successfully.');
    });

    mongoose.connection.on('error', (err) => {
      logger.error(`❌ MongoDB Connection Error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('⚠️ MongoDB disconnected.');
    });

    await mongoose.connect(envs.MONGODB_URI);
  } catch (error) {
    logger.error(error, '❌ Failed to connect to MongoDB');
    process.exit(1);
  }
};

export const disconnectDB = async (): Promise<void> => {
  try {
    await mongoose.disconnect();
    logger.info('💾 Disconnected from MongoDB.');
  } catch (error) {
    logger.error(error, '❌ Error disconnecting from MongoDB');
  }
};
