import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createDatabase } from '../src/database.js';
import { start } from '../src/server.js';
import { fixture, officialCsv, startWith } from './helpers.js';

describe('inicialização', () => {
  it('usa data/Movielist.csv e a porta 3000 por padrão', async () => {
    const config = loadConfig({});
    expect(config).toStrictEqual({ port: 3000, csvPath: officialCsv });

    const server = await start({ ...config, port: 0 });
    try {
      const response = await request(server.url).get('/movies');
      expect(response.body).toHaveLength(206);
    } finally {
      await server.close();
    }
  });

  it('lê o CSV e a porta das variáveis de ambiente', async () => {
    const config = loadConfig({ CSV_PATH: 'test/fixtures/single-interval.csv', PORT: '0' });
    const server = await start(config);

    try {
      const response = await request(server.url).get('/movies');
      expect(response.body).toHaveLength(2);
    } finally {
      await server.close();
    }
  });

  it.each([
    ['missing-column.csv', 'CSV sem as colunas: studios'],
    ['invalid-year.csv', 'Ano inválido no registro 1 do CSV: "abc"'],
    ['empty-title.csv', 'Título vazio no registro 1 do CSV'],
  ])('não sobe com %s', async (file, message) => {
    await expect(start({ port: 0, csvPath: fixture(file) })).rejects.toThrow(message);
  });

  it('não sobe quando o CSV não existe', async () => {
    await expect(start({ port: 0, csvPath: fixture('nao-existe.csv') })).rejects.toThrow(/ENOENT/);
  });

  it('não sobe quando a porta já está em uso', async () => {
    const first = await start({ port: 0, csvPath: officialCsv });
    const port = Number(new URL(first.url).port);

    try {
      await expect(start({ port, csvPath: officialCsv })).rejects.toThrow(/EADDRINUSE/);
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
      expect(Object.keys(spec.body.paths)).toStrictEqual([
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
    const db = createDatabase();
    db.close();

    const response = await request(createApp(db)).get('/producers/intervals');

    expect(response.status).toBe(500);
    expect(response.body).toStrictEqual({ error: 'Erro interno' });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
