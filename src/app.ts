import express, { type Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import type { Db } from './database.js';
import { openapi } from './docs/openapi.js';
import { errorHandler, notFound } from './http/middlewares.js';
import { MovieRepository } from './movies/movie.repository.js';
import { movieRoutes } from './movies/movie.routes.js';
import { ProducerRepository } from './producers/producer.repository.js';
import { producerRoutes } from './producers/producer.routes.js';
import { ProducerService } from './producers/producer.service.js';

export function createApp(db: Db): Express {
  const app = express();
  app.disable('x-powered-by');

  app.get('/', (_req, res) => res.redirect('/docs'));
  app.get('/docs/openapi.json', (_req, res) => res.json(openapi));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

  app.use('/movies', movieRoutes(new MovieRepository(db)));
  app.use('/producers', producerRoutes(new ProducerService(new ProducerRepository(db))));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
