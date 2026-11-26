import type { MovieRepository } from '../movies/movie.js';
import type { ProducerRepository } from '../producers/producer.js';
import { createKyselyDatabase } from './kysely/database.js';
import { createSqlDatabase } from './sql/database.js';

export interface Database {
  movies: MovieRepository;
  producers: ProducerRepository;
  close(): Promise<void>;
}

const factories = {
  kysely: createKyselyDatabase,
  sql: createSqlDatabase,
} satisfies Record<string, () => Promise<Database>>;

export type Client = keyof typeof factories;

export const clients = Object.keys(factories) as Client[];

export function createDatabase(client: Client): Promise<Database> {
  return factories[client]();
}
