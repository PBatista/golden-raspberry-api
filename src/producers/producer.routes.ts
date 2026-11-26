import { Router } from 'express';
import { onlyGet } from '../http/middlewares.js';
import type { ProducerService } from './producer.service.js';

export function producerRoutes(service: ProducerService): Router {
  return Router()
    .get('/intervals', (_req, res) => {
      res.json(service.getIntervals());
    })
    .all('/intervals', onlyGet);
}
