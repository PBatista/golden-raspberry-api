import path from 'node:path';
import request from 'supertest';
import { start, type Server } from '../src/server.js';

export const officialCsv = path.resolve('data/Movielist.csv');

export function fixture(name: string): string {
  return path.resolve('test/fixtures', name);
}

export async function startWith(csvPath: string) {
  const server: Server = await start({ port: 0, csvPath });
  return { server, api: request(server.url) };
}
