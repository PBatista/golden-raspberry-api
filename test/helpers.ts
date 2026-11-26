import path from 'node:path';
import request from 'supertest';
import { loadConfig, type Config } from '../src/config.js';
import type { Movie } from '../src/movies/movie.js';
import type { Intervals } from '../src/producers/producer.js';
import { start, type Server } from '../src/server.js';

export const asMovies = (response: { body: unknown }) => response.body as Movie[];

export const asIntervals = (response: { body: unknown }) => response.body as Intervals;

export const officialCsv = path.resolve('data/Movielist.csv');

export function fixture(name: string): string {
  return path.resolve('test/fixtures', name);
}

export function configFor(csvPath: string): Config {
  return { ...loadConfig(), port: 0, csvPath };
}

export async function startWith(csvPath: string) {
  const server: Server = await start(configFor(csvPath));
  return { server, api: request(server.url) };
}
