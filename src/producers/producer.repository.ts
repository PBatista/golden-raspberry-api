import type { Db } from '../database.js';
import type { Win } from './producer.js';

export class ProducerRepository {
  constructor(private readonly db: Db) {}

  findWins(): Win[] {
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
