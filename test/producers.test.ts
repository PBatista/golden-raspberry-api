import { afterEach, describe, expect, it } from 'vitest';
import type { Server } from '../src/server.js';
import { asIntervals, fixture, officialCsv, startWith } from './helpers.js';

let server: Server | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function getIntervals(csvPath: string) {
  const started = await startWith(csvPath);
  server = started.server;
  return started.api.get('/producers/intervals');
}

const interval = (producer: string, previousWin: number, followingWin: number) => ({
  producer,
  interval: followingWin - previousWin,
  previousWin,
  followingWin,
});

describe('GET /producers/intervals', () => {
  it('retorna o resultado exato do CSV da proposta', async () => {
    const response = await getIntervals(officialCsv);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toStrictEqual({
      min: [interval('Joel Silver', 1990, 1991)],
      max: [interval('Matthew Vaughn', 2002, 2015)],
    });
  });

  it.each([
    {
      scenario: 'lista todos os empates no mínimo e no máximo',
      file: 'ties.csv',
      min: [interval('Producer 1', 2000, 2001), interval('Producer 2', 2010, 2011)],
      max: [interval('Producer 3', 1900, 1999), interval('Producer 4', 2000, 2099)],
    },
    {
      scenario: 'separa produtores por ",", " and " e ", and" sem quebrar nomes com "and"',
      file: 'multiple-producers.csv',
      min: [interval('Dave', 2003, 2004)],
      max: [interval('Andrew Anderson', 2012, 2020)],
    },
    {
      scenario: 'com 3+ vitórias usa cada par consecutivo, não a primeira e a última',
      file: 'three-wins.csv',
      min: [interval('Producer 1', 2000, 2001)],
      max: [interval('Producer 1', 2010, 2030)],
    },
    {
      scenario: 'considera só os filmes com winner = yes',
      file: 'winners-only.csv',
      min: [interval('Producer 2', 1996, 2000)],
      max: [interval('Producer 1', 1990, 1995)],
    },
    {
      scenario: 'repete o único intervalo em min e max',
      file: 'single-interval.csv',
      min: [interval('Producer 1', 2000, 2008)],
      max: [interval('Producer 1', 2000, 2008)],
    },
    {
      scenario: 'conta dois prêmios no mesmo ano como intervalo 0',
      file: 'same-year.csv',
      min: [interval('Producer 1', 2000, 2000)],
      max: [interval('Producer 1', 2000, 2010)],
    },
    {
      scenario: 'mescla filmes e produtores repetidos',
      file: 'duplicates.csv',
      min: [interval('Producer 1', 2000, 2004)],
      max: [interval('Producer 1', 2000, 2004)],
    },
    {
      scenario: 'aceita BOM, CRLF, linhas vazias, espaços e colunas fora de ordem',
      file: 'messy.csv',
      min: [interval('Producer 1', 2000, 2003)],
      max: [interval('Producer 1', 2000, 2003)],
    },
    {
      scenario: 'retorna listas vazias sem bicampeões',
      file: 'no-intervals.csv',
      min: [],
      max: [],
    },
    {
      scenario: 'retorna listas vazias com CSV só de cabeçalho',
      file: 'header-only.csv',
      min: [],
      max: [],
    },
    { scenario: 'retorna listas vazias com CSV vazio', file: 'empty.csv', min: [], max: [] },
  ])('$scenario', async ({ file, min, max }) => {
    const response = await getIntervals(fixture(file));

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({ min, max });
  });

  it('responde 405 com Allow para métodos diferentes de GET', async () => {
    const started = await startWith(officialCsv);
    server = started.server;

    const response = await started.api.post('/producers/intervals');
    const options = await started.api.options('/producers/intervals');

    expect(response.status).toBe(405);
    expect(response.headers.allow).toBe('GET, HEAD, OPTIONS');
    expect(response.body).toStrictEqual({ error: 'Método POST não permitido' });
    expect(options.status).toBe(204);
    expect(options.headers.allow).toBe('GET, HEAD, OPTIONS');
  });

  it('ignora parâmetros de consulta e barra no final', async () => {
    const started = await startWith(officialCsv);
    server = started.server;

    const response = await started.api.get('/producers/intervals/?foo=bar');

    expect(response.status).toBe(200);
    expect(asIntervals(response).min).toStrictEqual([interval('Joel Silver', 1990, 1991)]);
  });
});
