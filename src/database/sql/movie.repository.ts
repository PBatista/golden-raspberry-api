import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { Movie, MovieFilter, MovieRepository, NewMovie } from '../../movies/movie.js';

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

export class SqlMovieRepository implements MovieRepository {
  constructor(private readonly db: DatabaseSync) {}

  async insertMany(movies: NewMovie[]): Promise<void> {
    const insertMovie = this.db.prepare(`
      INSERT INTO movie (year, title, studios, winner) VALUES (?, ?, ?, ?)
      ON CONFLICT (year, title) DO UPDATE SET winner = MAX(winner, excluded.winner)
      RETURNING id
    `);
    const insertProducer = this.db.prepare(`
      INSERT INTO producer (name) VALUES (?)
      ON CONFLICT (name) DO UPDATE SET name = excluded.name
      RETURNING id
    `);
    const link = this.db.prepare(
      'INSERT OR IGNORE INTO movie_producer (movie_id, producer_id) VALUES (?, ?)',
    );

    this.db.exec('BEGIN');
    for (const movie of movies) {
      const { id } = insertMovie.get(
        movie.year,
        movie.title,
        movie.studios,
        Number(movie.winner),
      ) as { id: number };
      for (const producer of movie.producers) {
        link.run(id, (insertProducer.get(producer) as { id: number }).id);
      }
    }
    this.db.exec('COMMIT');
  }

  async findAll(filter: MovieFilter = {}): Promise<Movie[]> {
    const where: string[] = [];
    const params: Record<string, SQLInputValue> = {};
    if (filter.winner !== undefined) {
      where.push('m.winner = @winner');
      params.winner = Number(filter.winner);
    }
    if (filter.year !== undefined) {
      where.push('m.year = @year');
      params.year = filter.year;
    }

    const conditions = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`${selectMovies} ${conditions} ORDER BY m.year, m.id`)
      .all(params) as unknown as MovieRow[];

    return rows.map(toMovie);
  }

  async findById(id: number): Promise<Movie | undefined> {
    const row = this.db.prepare(`${selectMovies} WHERE m.id = ?`).get(id) as MovieRow | undefined;
    return row && toMovie(row);
  }
}

function toMovie(row: MovieRow): Movie {
  return {
    id: row.id,
    year: row.year,
    title: row.title,
    studios: row.studios,
    producers: JSON.parse(row.producers) as string[],
    winner: row.winner === 1,
  };
}
