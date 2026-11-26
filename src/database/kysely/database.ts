import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { Kysely, SqliteDialect, type SqliteDatabase } from 'kysely';
import type { Database } from '../database.js';
import { KyselyMovieRepository } from './movie.repository.js';
import { KyselyProducerRepository } from './producer.repository.js';
import { createSchema, type Tables } from './schema.js';

export async function createKyselyDatabase(): Promise<Database> {
  const db = new Kysely<Tables>({
    dialect: new SqliteDialect({ database: adapt(new DatabaseSync(':memory:')) }),
  });
  await createSchema(db);

  return {
    movies: new KyselyMovieRepository(db),
    producers: new KyselyProducerRepository(db),
    close: () => db.destroy(),
  };
}

function adapt(db: DatabaseSync): SqliteDatabase {
  return {
    close: () => {
      db.close();
    },
    prepare: (query) => {
      const statement = db.prepare(query);
      return {
        reader: statement.columns().length > 0,
        all: (params) => statement.all(...(params as SQLInputValue[])),
        run: (params) => statement.run(...(params as SQLInputValue[])),
        iterate: (params) => statement.iterate(...(params as SQLInputValue[])),
      };
    },
  };
}
