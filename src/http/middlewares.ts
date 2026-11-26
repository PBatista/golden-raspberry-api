import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from './errors.js';

export const onlyGet: RequestHandler = (req, res) => {
  res
    .set('Allow', 'GET')
    .status(405)
    .json({ error: `Método ${req.method} não permitido` });
};

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ error: `Recurso ${req.path} não encontrado` });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Erro interno' });
};
