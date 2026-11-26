import { Router } from 'express';
import { HttpError } from '../http/errors.js';
import { onlyGet } from '../http/middlewares.js';
import type { MovieFilter, MovieRepository } from './movie.js';

export function movieRoutes(movies: MovieRepository): Router {
  return Router()
    .get('/', async (req, res) => {
      res.json(await movies.findAll(toFilter(req.query)));
    })
    .get('/:id', async (req, res) => {
      const id = toNumber(req.params.id, 'id');
      const movie = await movies.findById(id);
      if (!movie) throw new HttpError(404, `Filme ${id} não encontrado`);
      res.json(movie);
    })
    .all(['/', '/:id'], onlyGet);
}

function toFilter(query: Record<string, unknown>): MovieFilter {
  const filter: MovieFilter = {};
  if (query.winner !== undefined) {
    if (query.winner !== 'true' && query.winner !== 'false') {
      throw new HttpError(400, 'O parâmetro "winner" deve ser true ou false');
    }
    filter.winner = query.winner === 'true';
  }
  if (query.year !== undefined) {
    filter.year = toNumber(query.year, 'year');
  }
  return filter;
}

function toNumber(value: unknown, name: string): number {
  const number = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(number)) {
    throw new HttpError(400, `O parâmetro "${name}" deve ser um inteiro positivo`);
  }
  return number;
}
