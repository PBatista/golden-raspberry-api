import type { Db } from '../database.js';
import type { Movie, MovieFilter, NewMovie } from './movie.js';

interface MovieRow {
  id: number;
  year: number;
  title: string;
  studios: string;
  producers: string;
  winner: 0 | 1;
}

const selectMovies = `
  SELECT m.id, m.year, m.title, m.studios, m.winner,
         (SELECT json_group_array(name)
            FROM (SELECT p.name
                    FROM movie_producer mp
                    JOIN producer p ON p.id = mp.producer_id
                   WHERE mp.movie_id = m.id
                   ORDER BY p.name)) AS producers
    FROM movie m
`;

export class MovieRepository {
  constructor(private readonly db: Db) {}

  insertMany(movies: NewMovie[]): void {
    const insertMovie = this.db.prepare<[number, string, string, number], { id: number }>(`
      INSERT INTO movie (year, title, studios, winner) VALUES (?, ?, ?, ?)
      ON CONFLICT (year, title) DO UPDATE SET winner = MAX(winner, excluded.winner)
      RETURNING id
    `);
    const insertProducer = this.db.prepare<[string], { id: number }>(`
      INSERT INTO producer (name) VALUES (?)
      ON CONFLICT (name) DO UPDATE SET name = excluded.name
      RETURNING id
    `);
    const link = this.db.prepare<[number, number]>(
      'INSERT OR IGNORE INTO movie_producer (movie_id, producer_id) VALUES (?, ?)',
    );

    this.db.transaction(() => {
      for (const movie of movies) {
        const { id } = insertMovie.get(
          movie.year,
          movie.title,
          movie.studios,
          Number(movie.winner),
        )!;
        for (const producer of movie.producers) {
          link.run(id, insertProducer.get(producer)!.id);
        }
      }
    })();
  }

  findAll(filter: MovieFilter = {}): Movie[] {
    const where: string[] = [];
    if (filter.winner !== undefined) where.push('m.winner = @winner');
    if (filter.year !== undefined) where.push('m.year = @year');

    const conditions = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const params = { winner: Number(filter.winner), year: filter.year ?? null };

    return this.db
      .prepare<typeof params, MovieRow>(`${selectMovies} ${conditions} ORDER BY m.year, m.id`)
      .all(params)
      .map(toMovie);
  }

  findById(id: number): Movie | undefined {
    const row = this.db.prepare<[number], MovieRow>(`${selectMovies} WHERE m.id = ?`).get(id);
    return row && toMovie(row);
  }
}

function toMovie(row: MovieRow): Movie {
  return { ...row, producers: JSON.parse(row.producers) as string[], winner: row.winner === 1 };
}
