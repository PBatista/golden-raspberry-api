import type { AddressInfo } from 'node:net';
import { createApp } from './app.js';
import type { Config } from './config.js';
import { createDatabase } from './database/database.js';
import { readMovies } from './movies/movie.csv.js';

export interface Server {
  url: string;
  close(): Promise<void>;
}

export async function start(config: Config): Promise<Server> {
  const movies = await readMovies(config.csvPath);
  const database = await createDatabase(config.client);
  await database.movies.insertMany(movies);

  const server = createApp(database).listen(config.port);
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('listening', resolve).once('error', reject);
    });
  } catch (error) {
    await database.close();
    throw error;
  }

  const { port } = server.address() as AddressInfo;

  return {
    url: `http://localhost:${port}`,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await database.close();
    },
  };
}
