import express, { type Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import type { Database } from './database/database.js';
import { openapi } from './docs/openapi.js';
import { errorHandler, noSniff, notFound } from './http/middlewares.js';
import { movieRoutes } from './movies/movie.routes.js';
import { producerRoutes } from './producers/producer.routes.js';
import { ProducerService } from './producers/producer.service.js';

export function createApp(database: Database): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(noSniff);

  app.get('/', (_req, res) => {
    res.redirect('/docs');
  });
  app.get('/docs/openapi.json', (_req, res) => {
    res.json(openapi);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  app.use('/movies', movieRoutes(database.movies));
  app.use('/producers', producerRoutes(new ProducerService(database.producers)));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
