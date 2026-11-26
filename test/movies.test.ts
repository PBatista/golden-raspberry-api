import type { Agent } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from '../src/server.js';
import { fixture, officialCsv, startWith } from './helpers.js';

let server: Server;
let api: Agent;

beforeAll(async () => {
  ({ server, api } = await startWith(officialCsv));
});

afterAll(() => server.close());

describe('GET /movies', () => {
  it('lista todos os filmes do CSV em ordem de ano', async () => {
    const response = await api.get('/movies');

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(206);
    expect(response.body[0]).toStrictEqual({
      id: 1,
      year: 1980,
      title: "Can't Stop the Music",
      studios: 'Associated Film Distribution',
      producers: ['Allan Carr'],
      winner: true,
    });
    const years = response.body.map((movie: { year: number }) => movie.year);
    expect(years).toStrictEqual([...years].sort((a, b) => a - b));
  });

  it('filtra vencedores e indicados', async () => {
    const winners = await api.get('/movies?winner=true');
    const nominees = await api.get('/movies?winner=false');

    expect(winners.body).toHaveLength(42);
    expect(nominees.body).toHaveLength(164);
    expect(winners.body.every((movie: { winner: boolean }) => movie.winner)).toBe(true);
    expect(nominees.body.every((movie: { winner: boolean }) => !movie.winner)).toBe(true);
  });

  it('combina os filtros de ano e vencedor', async () => {
    const response = await api.get('/movies?winner=true&year=1990');

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([
      {
        id: 56,
        year: 1990,
        title: 'The Adventures of Ford Fairlane',
        studios: '20th Century Fox',
        producers: ['Joel Silver', 'Steven Perry'],
        winner: true,
      },
      {
        id: 57,
        year: 1990,
        title: "Ghosts Can't Do It",
        studios: 'Triumph Releasing',
        producers: ['Bo Derek'],
        winner: true,
      },
    ]);
  });

  it('retorna lista vazia quando nenhum filme atende ao filtro', async () => {
    const response = await api.get('/movies?year=1900');

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  it.each([
    ['/movies?winner=yes', 'O parâmetro "winner" deve ser true ou false'],
    ['/movies?winner=true&winner=false', 'O parâmetro "winner" deve ser true ou false'],
    ['/movies?winner=', 'O parâmetro "winner" deve ser true ou false'],
    ['/movies?year=abc', 'O parâmetro "year" deve ser um inteiro positivo'],
    ['/movies?year=0', 'O parâmetro "year" deve ser um inteiro positivo'],
    ['/movies?year=', 'O parâmetro "year" deve ser um inteiro positivo'],
    ['/movies?year=1990.5', 'O parâmetro "year" deve ser um inteiro positivo'],
    ['/movies?year=99999999999999999999', 'O parâmetro "year" deve ser um inteiro positivo'],
  ])('responde 400 para %s', async (url, error) => {
    const response = await api.get(url);

    expect(response.status).toBe(400);
    expect(response.body).toStrictEqual({ error });
  });

  it('responde HEAD como GET, sem corpo', async () => {
    const response = await api.head('/movies');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.text).toBeUndefined();
  });

  it('responde OPTIONS com 204 e os métodos aceitos', async () => {
    const response = await api.options('/movies');

    expect(response.status).toBe(204);
    expect(response.headers.allow).toBe('GET, HEAD, OPTIONS');
  });
});

describe('GET /movies/:id', () => {
  it('retorna o filme com os produtores separados', async () => {
    const response = await api.get('/movies/56');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: 56, producers: ['Joel Silver', 'Steven Perry'] });
  });

  it.each(['999', '9999999999'])('responde 404 para id inexistente %s', async (id) => {
    const response = await api.get(`/movies/${id}`);

    expect(response.status).toBe(404);
    expect(response.body).toStrictEqual({ error: `Filme ${id} não encontrado` });
  });

  it.each(['abc', '0', '-1', '1.5', '01', '99999999999999999999'])(
    'responde 400 para id %s',
    async (id) => {
      const response = await api.get(`/movies/${id}`);

      expect(response.status).toBe(400);
      expect(response.body).toStrictEqual({
        error: 'O parâmetro "id" deve ser um inteiro positivo',
      });
    },
  );

  it('responde 400 para URL com codificação inválida', async () => {
    const response = await api.get('/movies/%E0%A4%A');

    expect(response.status).toBe(400);
    expect(response.body).toStrictEqual({ error: 'Requisição inválida' });
  });

  it.each(['post', 'put', 'patch', 'delete'] as const)('responde 405 para %s', async (method) => {
    const response = await api[method]('/movies/1');

    expect(response.status).toBe(405);
    expect(response.headers.allow).toBe('GET, HEAD, OPTIONS');
    expect(response.body).toStrictEqual({ error: `Método ${method.toUpperCase()} não permitido` });
  });
});

describe('CSV com aspas', () => {
  it('aceita aspas no meio do título e campos entre aspas com ";"', async () => {
    const started = await startWith(fixture('quotes.csv'));

    try {
      const movies = await started.api.get('/movies');
      const intervals = await started.api.get('/producers/intervals');

      expect(movies.body.map((movie: { title: string }) => movie.title)).toStrictEqual([
        'The "Best" Movie',
        'Part 1; Part 2',
      ]);
      expect(intervals.body.min).toStrictEqual([
        { producer: 'Producer "Joe" 1', interval: 5, previousWin: 2000, followingWin: 2005 },
      ]);
    } finally {
      await started.server.close();
    }
  });
});

describe('produtores de filmes com vários nomes', () => {
  it('separa os nomes de cada filme', async () => {
    const started = await startWith(fixture('multiple-producers.csv'));

    try {
      const response = await started.api.get('/movies');

      expect(response.body.map((movie: { producers: string[] }) => movie.producers)).toStrictEqual([
        ['Alice', 'Bob', 'Carol'],
        ['Bob', 'Dave'],
        ['Alice', 'Carol', 'Dave'],
        ['Bob', 'Erin Smith'],
        ['Andrew Anderson', 'Erin Smith'],
        ['Andrew Anderson'],
      ]);
    } finally {
      await started.server.close();
    }
  });

  it('retorna lista vazia para filme sem produtores', async () => {
    const started = await startWith(fixture('no-producers.csv'));

    try {
      const movies = await started.api.get('/movies');
      const intervals = await started.api.get('/producers/intervals');

      expect(movies.body.map((movie: { producers: string[] }) => movie.producers)).toStrictEqual([
        [],
        ['Producer 1'],
      ]);
      expect(intervals.body).toStrictEqual({ min: [], max: [] });
    } finally {
      await started.server.close();
    }
  });
});
