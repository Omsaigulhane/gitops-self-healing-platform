import express from 'express';
import pool from './db/pool.js';
import * as tasksRepository from './repositories/tasks.js';
import { createTasksRouter } from './routes/tasks.js';

export function createApp({ repository = tasksRepository, checkDatabase = () => pool.query('SELECT 1') } = {}) {
  const app = express();
  app.use(express.json());

  app.get('/health', (_request, response) => {
    response.status(200).json({ status: 'ok', service: 'task-api' });
  });

  app.get('/ready', async (_request, response) => {
    try {
      await checkDatabase();
      return response.status(200).json({ status: 'ready', service: 'task-api' });
    } catch {
      return response.status(503).json({
        error: { code: 'DATABASE_UNAVAILABLE', message: 'Database is unavailable.' },
      });
    }
  });

  app.use('/api/tasks', createTasksRouter(repository));

  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'ROUTE_NOT_FOUND', message: 'Route not found.' },
    });
  });

  app.use((error, _request, response, _next) => {
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
      return response.status(400).json({
        error: { code: 'INVALID_JSON', message: 'Request body must contain valid JSON.' },
      });
    }

    return response.status(500).json({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' },
    });
  });

  return app;
}

const app = createApp();

export default app;
