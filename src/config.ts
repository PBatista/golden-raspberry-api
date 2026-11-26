import path from 'node:path';
import { clients, type Client } from './database/database.js';

export interface Config {
  port: number;
  csvPath: string;
  client: Client;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const client = env.DB_CLIENT || 'kysely';
  if (!clients.includes(client as Client)) {
    throw new Error(`DB_CLIENT inválido: "${client}". Use ${clients.join(' ou ')}`);
  }

  return {
    port: Number(env.PORT || 3000),
    csvPath: path.resolve(env.CSV_PATH || 'data/Movielist.csv'),
    client: client as Client,
  };
}
