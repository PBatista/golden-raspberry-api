import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from './errors.js';

const allowed = 'GET, HEAD, OPTIONS';

export const noSniff: RequestHandler = (_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  next();
};

export const onlyGet: RequestHandler = (req, res) => {
  res.set('Allow', allowed);
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  res.status(405).json({ error: `Método ${req.method} não permitido` });
};

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ error: `Recurso ${req.path} não encontrado` });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (isClientError(error)) {
    res.status(error.status).json({ error: 'Requisição inválida' });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Erro interno' });
};

function isClientError(error: unknown): error is { status: number } {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
}
