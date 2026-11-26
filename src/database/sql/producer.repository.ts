import type { DatabaseSync } from 'node:sqlite';
import type { ProducerRepository, Win } from '../../producers/producer.js';

export class SqlProducerRepository implements ProducerRepository {
  constructor(private readonly db: DatabaseSync) {}

  async findWins(): Promise<Win[]> {
    return this.db
      .prepare(
        `SELECT p.name AS producer, m.year
           FROM movie m
           JOIN movie_producer mp ON mp.movie_id = m.id
           JOIN producer p ON p.id = mp.producer_id
          WHERE m.winner = 1
          ORDER BY p.name, m.year`,
      )
      .all() as unknown as Win[];
  }
}
