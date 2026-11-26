import { loadConfig } from './config.js';
import { start } from './server.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const server = await start(config);

  console.log(`CSV carregado: ${config.csvPath} (banco: ${config.client})`);
  console.log(`API: ${server.url}  |  Swagger: ${server.url}/docs`);

  const stop = () => void server.close().then(() => process.exit(0));
  process.once('SIGINT', stop).once('SIGTERM', stop);
}

main().catch((error: unknown) => {
  console.error('Falha ao iniciar a API:', error instanceof Error ? error.message : error);
  process.exit(1);
});
