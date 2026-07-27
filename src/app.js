import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiRouter } from './api/routes/index.js';

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);
const publicDirectory = path.resolve(currentDirectory, '../public');

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api', apiRouter);
  app.use(express.static(publicDirectory, { extensions: ['html'] }));

  app.use('/api/*splat', (_request, response) => {
    response.status(404).json({ error: 'API route not found' });
  });

  app.use((_request, response) => {
    response.status(404).sendFile(path.join(publicDirectory, '404.html'));
  });

  return app;
}

export default createApp();
