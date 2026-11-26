import type { Generated, Kysely } from 'kysely';

export interface Tables {
  movie: {
    id: Generated<number>;
    year: number;
    title: string;
    studios: string;
    winner: number;
  };
  producer: {
    id: Generated<number>;
    name: string;
  };
  movie_producer: {
    movie_id: number;
    producer_id: number;
  };
}

export async function createSchema(db: Kysely<Tables>): Promise<void> {
  await db.schema
    .createTable('movie')
    .addColumn('id', 'integer', (column) => column.primaryKey())
    .addColumn('year', 'integer', (column) => column.notNull())
    .addColumn('title', 'text', (column) => column.notNull())
    .addColumn('studios', 'text', (column) => column.notNull())
    .addColumn('winner', 'integer', (column) => column.notNull())
    .addUniqueConstraint('movie_year_title_unique', ['year', 'title'])
    .execute();

  await db.schema
    .createTable('producer')
    .addColumn('id', 'integer', (column) => column.primaryKey())
    .addColumn('name', 'text', (column) => column.notNull().unique())
    .execute();

  await db.schema
    .createTable('movie_producer')
    .addColumn('movie_id', 'integer', (column) => column.notNull().references('movie.id'))
    .addColumn('producer_id', 'integer', (column) => column.notNull().references('producer.id'))
    .addPrimaryKeyConstraint('movie_producer_pk', ['movie_id', 'producer_id'])
    .execute();

  await db.schema
    .createIndex('idx_movie_winner_year')
    .on('movie')
    .columns(['winner', 'year'])
    .execute();

  await db.schema
    .createIndex('idx_movie_producer_producer')
    .on('movie_producer')
    .column('producer_id')
    .execute();
}
