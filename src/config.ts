import path from 'node:path';

export interface Config {
  port: number;
  csvPath: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT || 3000),
    csvPath: path.resolve(env.CSV_PATH || 'data/Movielist.csv'),
  };
}
