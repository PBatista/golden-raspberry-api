import type { Kysely, SelectQueryBuilder } from 'kysely';
import type { Movie, MovieFilter, MovieRepository, NewMovie } from '../../movies/movie.js';
import type { Tables } from './schema.js';

type MovieQuery = SelectQueryBuilder<Tables, 'movie', object>;

export class KyselyMovieRepository implements MovieRepository {
  constructor(private readonly db: Kysely<Tables>) {}

  async insertMany(movies: NewMovie[]): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      for (const movie of movies) {
        const { id } = await trx
          .insertInto('movie')
          .values({
            year: movie.year,
            title: movie.title,
            studios: movie.studios,
            winner: Number(movie.winner),
          })
          .onConflict((conflict) =>
            conflict.columns(['year', 'title']).doUpdateSet((eb) => ({
              winner: eb.fn<number>('max', ['movie.winner', 'excluded.winner']),
            })),
          )
          .returning('id')
          .executeTakeFirstOrThrow();

        for (const name of movie.producers) {
          const producer = await trx
            .insertInto('producer')
            .values({ name })
            .onConflict((conflict) => conflict.column('name').doUpdateSet({ name }))
            .returning('id')
            .executeTakeFirstOrThrow();

          await trx
            .insertInto('movie_producer')
            .values({ movie_id: id, producer_id: producer.id })
            .onConflict((conflict) => conflict.doNothing())
            .execute();
        }
      }
    });
  }

  findAll(filter: MovieFilter = {}): Promise<Movie[]> {
    return this.load(
      this.db
        .selectFrom('movie')
        .$if(filter.winner !== undefined, (query) =>
          query.where('movie.winner', '=', Number(filter.winner)),
        )
        .$if(filter.year !== undefined, (query) => query.where('movie.year', '=', filter.year!)),
    );
  }

  async findById(id: number): Promise<Movie | undefined> {
    const [movie] = await this.load(this.db.selectFrom('movie').where('movie.id', '=', id));
    return movie;
  }

  private async load(query: MovieQuery): Promise<Movie[]> {
    const movies = await query
      .selectAll('movie')
      .orderBy('movie.year')
      .orderBy('movie.id')
      .execute();

    const producers = await this.db
      .selectFrom('movie_producer')
      .innerJoin('producer', 'producer.id', 'movie_producer.producer_id')
      .select(['movie_producer.movie_id as movieId', 'producer.name'])
      .where('movie_producer.movie_id', 'in', query.select('movie.id'))
      .orderBy('producer.name')
      .execute();

    const namesByMovie = Map.groupBy(producers, (producer) => producer.movieId);

    return movies.map((movie) => ({
      id: movie.id,
      year: movie.year,
      title: movie.title,
      studios: movie.studios,
      producers: namesByMovie.get(movie.id)?.map((producer) => producer.name) ?? [],
      winner: movie.winner === 1,
    }));
  }
}
