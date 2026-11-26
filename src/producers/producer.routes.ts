import { Router } from 'express';
import { onlyGet } from '../http/middlewares.js';
import type { ProducerService } from './producer.service.js';

export function producerRoutes(service: ProducerService): Router {
  return Router()
    .get('/intervals', async (_req, res) => {
      res.json(await service.getIntervals());
    })
    .all('/intervals', onlyGet);
}
