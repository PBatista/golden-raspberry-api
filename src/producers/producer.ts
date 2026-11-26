export interface Win {
  producer: string;
  year: number;
}

export interface Interval {
  producer: string;
  interval: number;
  previousWin: number;
  followingWin: number;
}

export interface Intervals {
  min: Interval[];
  max: Interval[];
}

export interface ProducerRepository {
  findWins(): Promise<Win[]>;
}
