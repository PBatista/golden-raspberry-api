import type { Kysely } from 'kysely';
import type { ProducerRepository, Win } from '../../producers/producer.js';
import type { Tables } from './schema.js';

export class KyselyProducerRepository implements ProducerRepository {
  constructor(private readonly db: Kysely<Tables>) {}

  findWins(): Promise<Win[]> {
    return this.db
      .selectFrom('movie')
      .innerJoin('movie_producer', 'movie_producer.movie_id', 'movie.id')
      .innerJoin('producer', 'producer.id', 'movie_producer.producer_id')
      .select(['producer.name as producer', 'movie.year'])
      .where('movie.winner', '=', 1)
      .orderBy('producer.name')
      .orderBy('movie.year')
      .execute();
  }
}
