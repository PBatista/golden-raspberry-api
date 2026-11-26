import { loadConfig } from './config.js';
import { start } from './server.js';

const config = loadConfig();

start(config)
  .then((server) => {
    console.log(`CSV carregado: ${config.csvPath}`);
    console.log(`API: ${server.url}  |  Swagger: ${server.url}/docs`);

    const stop = () => void server.close().then(() => process.exit(0));
    process.once('SIGINT', stop).once('SIGTERM', stop);
  })
  .catch((error: unknown) => {
    console.error('Falha ao iniciar a API:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
