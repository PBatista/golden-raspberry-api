export interface Movie {
  id: number;
  year: number;
  title: string;
  studios: string;
  producers: string[];
  winner: boolean;
}

export type NewMovie = Omit<Movie, 'id'>;

export interface MovieFilter {
  winner?: boolean;
  year?: number;
}

export interface MovieRepository {
  insertMany(movies: NewMovie[]): Promise<void>;
  findAll(filter?: MovieFilter): Promise<Movie[]>;
  findById(id: number): Promise<Movie | undefined>;
}
