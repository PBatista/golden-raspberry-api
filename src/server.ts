import type { Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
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

  try {
    await database.movies.insertMany(movies);
    const server = await listen(createApp(database), config.port);
    const { port } = server.address() as AddressInfo;

    return {
      url: `http://localhost:${port}`,
      close: async () => {
        await new Promise<void>((resolve) => {
          server.close(() => {
            resolve();
          });
        });
        await database.close();
      },
    };
  } catch (error) {
    await database.close();
    throw error;
  }
}

function listen(app: Express, port: number): Promise<HttpServer> {
  return new Promise((resolve, reject) => {
    const server = app.listen(port);
    server.once('error', reject);
    server.once('listening', () => {
      server.off('error', reject);
      resolve(server);
    });
  });
}
