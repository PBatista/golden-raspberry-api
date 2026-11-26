import path from 'node:path';
import { clients, type Client } from './database/database.js';

export interface Config {
  port: number;
  csvPath: string;
  client: Client;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT inválida: "${env.PORT}". Use um número de 0 a 65535`);
  }

  const client = env.DB_CLIENT || 'kysely';
  if (!clients.includes(client as Client)) {
    throw new Error(`DB_CLIENT inválido: "${client}". Use ${clients.join(' ou ')}`);
  }

  return {
    port,
    csvPath: path.resolve(env.CSV_PATH || 'data/Movielist.csv'),
    client: client as Client,
  };
}
