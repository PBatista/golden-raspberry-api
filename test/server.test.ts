import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createDatabase } from '../src/database/database.js';
import { start } from '../src/server.js';
import { configFor, fixture, officialCsv, startWith } from './helpers.js';

const client = loadConfig().client;

describe('inicialização', () => {
  it('usa data/Movielist.csv, a porta 3000 e o Kysely por padrão', async () => {
    const config = loadConfig({});
    expect(config).toStrictEqual({ port: 3000, csvPath: officialCsv, client: 'kysely' });

    const server = await start({ ...config, port: 0, client });
    try {
      const response = await request(server.url).get('/movies');
      expect(response.body).toHaveLength(206);
    } finally {
      await server.close();
    }
  });

  it('lê o CSV, a porta e o banco das variáveis de ambiente', async () => {
    const config = loadConfig({
      CSV_PATH: 'test/fixtures/single-interval.csv',
      PORT: '0',
      DB_CLIENT: client,
    });
    const server = await start(config);

    try {
      const response = await request(server.url).get('/movies');
      expect(config.client).toBe(client);
      expect(response.body).toHaveLength(2);
    } finally {
      await server.close();
    }
  });

  it('recusa DB_CLIENT desconhecido', () => {
    expect(() => loadConfig({ DB_CLIENT: 'prisma' })).toThrow(
      'DB_CLIENT inválido: "prisma". Use kysely ou sql',
    );
  });

  it.each(['abc', '-1', '65536', '80.5'])('recusa PORT inválida %s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(
      `PORT inválida: "${port}". Use um número de 0 a 65535`,
    );
  });

  it.each([
    ['missing-column.csv', 'CSV sem as colunas: studios'],
    ['header-missing-column.csv', 'CSV sem as colunas: producers, winner'],
    ['invalid-year.csv', 'Ano inválido no registro 1 do CSV: "abc"'],
    ['huge-year.csv', 'Ano inválido no registro 2 do CSV: "99999999999999999999"'],
    ['empty-title.csv', 'Título vazio no registro 1 do CSV'],
  ])('não sobe com %s', async (file, message) => {
    await expect(start(configFor(fixture(file)))).rejects.toThrow(message);
  });

  it('não sobe quando o CSV não existe', async () => {
    await expect(start(configFor(fixture('nao-existe.csv')))).rejects.toThrow(/ENOENT/);
  });

  it('não sobe quando a porta já está em uso', async () => {
    const first = await start(configFor(officialCsv));
    const port = Number(new URL(first.url).port);

    try {
      await expect(start({ ...configFor(officialCsv), port })).rejects.toThrow(/EADDRINUSE/);
    } finally {
      await first.close();
    }
  });
});

describe('documentação e erros', () => {
  it('serve o Swagger e o contrato OpenAPI', async () => {
    const { server, api } = await startWith(officialCsv);

    try {
      const root = await api.get('/');
      const ui = await api.get('/docs/');
      const spec = await api.get('/docs/openapi.json');

      expect(root.status).toBe(302);
      expect(root.headers.location).toBe('/docs');
      expect(ui.status).toBe(200);
      expect(ui.text).toContain('swagger-ui');
      expect(spec.status).toBe(200);
      expect(Object.keys((spec.body as { paths: object }).paths)).toStrictEqual([
        '/producers/intervals',
        '/movies',
        '/movies/{id}',
      ]);
    } finally {
      await server.close();
    }
  });

  it('responde 404 em JSON para recurso inexistente', async () => {
    const { server, api } = await startWith(officialCsv);

    try {
      const response = await api.get('/producers');

      expect(response.status).toBe(404);
      expect(response.body).toStrictEqual({ error: 'Recurso /producers não encontrado' });
    } finally {
      await server.close();
    }
  });

  it('responde 500 em JSON quando o banco falha', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const database = await createDatabase(client);
    await database.close();

    const response = await request(createApp(database)).get('/producers/intervals');

    expect(response.status).toBe(500);
    expect(response.body).toStrictEqual({ error: 'Erro interno' });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
