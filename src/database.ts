import { DatabaseSync } from 'node:sqlite';

export type Db = DatabaseSync;

const schema = `
  CREATE TABLE movie (
    id      INTEGER PRIMARY KEY,
    year    INTEGER NOT NULL,
    title   TEXT    NOT NULL,
    studios TEXT    NOT NULL,
    winner  INTEGER NOT NULL CHECK (winner IN (0, 1)),
    UNIQUE (year, title)
  );

  CREATE TABLE producer (
    id   INTEGER PRIMARY KEY,
    name TEXT    NOT NULL UNIQUE
  );

  CREATE TABLE movie_producer (
    movie_id    INTEGER NOT NULL REFERENCES movie (id),
    producer_id INTEGER NOT NULL REFERENCES producer (id),
    PRIMARY KEY (movie_id, producer_id)
  ) WITHOUT ROWID;

  CREATE INDEX idx_movie_winner_year ON movie (winner, year);
  CREATE INDEX idx_movie_producer_producer ON movie_producer (producer_id);
`;

export function createDatabase(): Db {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  return db;
}
