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
