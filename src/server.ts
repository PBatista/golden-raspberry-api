import type { AddressInfo } from 'node:net';
import { createApp } from './app.js';
import type { Config } from './config.js';
import { createDatabase } from './database.js';
import { readMovies } from './movies/movie.csv.js';
import { MovieRepository } from './movies/movie.repository.js';

export interface Server {
  url: string;
  close(): Promise<void>;
}

export async function start(config: Config): Promise<Server> {
  const movies = await readMovies(config.csvPath);
  const db = createDatabase();
  new MovieRepository(db).insertMany(movies);

  const server = createApp(db).listen(config.port);
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve).once('error', reject);
  });

  const { port } = server.address() as AddressInfo;

  return {
    url: `http://localhost:${port}`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          db.close();
          resolve();
        });
      }),
  };
}
