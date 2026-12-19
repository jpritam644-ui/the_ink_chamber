import express from 'express';
import cors from 'cors';
import healthRoutes from './routes/healthRoutes.js';
import bookRoutes from './routes/bookRoutes.js';
import journalRoutes from './routes/journalRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import exploreRoutes from './routes/exploreRoutes.js';
import readerRoutes from './routes/readerRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = [
    process.env.APP_URL,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ].filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.run.app')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/books', bookRoutes);
  app.use('/api/journal', journalRoutes);
  app.use('/api/goals', goalRoutes);
  app.use('/api/stats', statsRoutes);
  app.use('/api/explore', exploreRoutes);
  app.use('/api/reader', readerRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
