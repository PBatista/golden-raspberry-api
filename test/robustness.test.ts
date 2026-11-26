import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Movie } from '../src/movies/movie.js';
import type { Server } from '../src/server.js';
import { asIntervals, asMovies, fixture, officialCsv, startWith } from './helpers.js';

let server: Server | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function startServer(csvPath: string) {
  const started = await startWith(csvPath);
  server = started.server;
  return started.api;
}

describe('injeção', () => {
  it('grava texto com SQL do CSV como dado, sem executar', async () => {
    const api = await startServer(fixture('injection.csv'));

    const movies = await api.get('/movies');
    const intervals = await api.get('/producers/intervals');

    expect(asMovies(movies).map((movie) => [movie.title, movie.producers])).toStrictEqual([
      ["Robert'); DROP TABLE movie; --", ["Producer ' OR '1'='1"]],
      ['Normal', ["Producer ' OR '1'='1"]],
    ]);
    expect(asIntervals(intervals).min).toStrictEqual([
      { producer: "Producer ' OR '1'='1", interval: 1, previousWin: 2000, followingWin: 2001 },
    ]);
  });

  it.each([
    '/movies?year=1990%20OR%201%3D1',
    "/movies?winner=true'--",
    '/movies/1%20OR%201%3D1',
    '/movies/1;DROP%20TABLE%20movie',
  ])('recusa %s com 400 e mantém os dados', async (url) => {
    const api = await startServer(officialCsv);

    const response = await api.get(url);
    const movies = await api.get('/movies');

    expect(response.status).toBe(400);
    expect(asMovies(movies)).toHaveLength(206);
  });
});

describe('concorrência', () => {
  it('responde igual a 100 requisições simultâneas', async () => {
    const api = await startServer(officialCsv);
    const urls = ['/producers/intervals', '/movies?winner=true', '/movies/56', '/movies/999'];

    const sequential = await Promise.all(urls.map((url) => api.get(url)));
    const concurrent = await Promise.all(
      Array.from({ length: 100 }, (_, index) => api.get(urls[index % urls.length]!)),
    );

    concurrent.forEach((response, index) => {
      const expected = sequential[index % urls.length]!;
      expect(response.status).toBe(expected.status);
      expect(response.body).toStrictEqual(expected.body);
    });
  });

  it('só responde depois de carregar todo o CSV', async () => {
    const api = await startServer(officialCsv);

    const response = await api.get('/movies');

    expect(asMovies(response)).toHaveLength(206);
  });
});

describe('CSV fora do padrão', () => {
  it('separa produtores em tempo linear mesmo com muitos espaços', async () => {
    const folder = await mkdtemp(path.join(tmpdir(), 'raspberry-'));
    const csvPath = path.join(folder, 'spaces.csv');
    const spaces = ' '.repeat(200_000);
    await writeFile(
      csvPath,
      `year;title;studios;producers;winner\n2000;Film;Studio;Producer A${spaces}and Producer B;yes\n`,
    );

    try {
      const api = await startServer(csvPath);
      const response = await api.get('/movies/1');

      expect((response.body as Movie).producers).toStrictEqual(['Producer A', 'Producer B']);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });

  it('trata campos ausentes no fim da linha como vazios', async () => {
    const api = await startServer(fixture('short-rows.csv'));

    const response = await api.get('/movies');

    expect(asMovies(response)).toStrictEqual([
      {
        id: 1,
        year: 2000,
        title: 'Film A',
        studios: 'Studio',
        producers: ['Producer 1'],
        winner: false,
      },
      { id: 2, year: 2001, title: 'Film B', studios: '', producers: [], winner: false },
    ]);
  });
});

describe('cabeçalhos', () => {
  it('envia X-Content-Type-Options: nosniff e não expõe o Express', async () => {
    const api = await startServer(officialCsv);

    const response = await api.get('/nada');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
