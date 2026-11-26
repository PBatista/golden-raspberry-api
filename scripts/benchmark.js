import { performance } from 'node:perf_hooks';
import { clients, createDatabase } from '../dist/database/database.js';
import { readMovies } from '../dist/movies/movie.csv.js';
import { ProducerService } from '../dist/producers/producer.service.js';

const movies = await readMovies(process.env.CSV_PATH || 'data/Movielist.csv');

const scenarios = [
  {
    name: 'Carga do CSV (cria o banco e insere tudo)',
    iterations: 200,
    run: async (client) => {
      const database = await createDatabase(client);
      await database.movies.insertMany(movies);
      await database.close();
    },
  },
  {
    name: 'GET /producers/intervals',
    iterations: 5000,
    run: (_client, database) => new ProducerService(database.producers).getIntervals(),
  },
  {
    name: 'GET /movies (todos)',
    iterations: 2000,
    run: (_client, database) => database.movies.findAll(),
  },
  {
    name: 'GET /movies?winner=true&year=1990',
    iterations: 5000,
    run: (_client, database) => database.movies.findAll({ winner: true, year: 1990 }),
  },
  {
    name: 'GET /movies/{id}',
    iterations: 5000,
    run: (_client, database) => database.movies.findById(56),
  },
];

async function measure(iterations, run) {
  for (let i = 0; i < Math.ceil(iterations / 10); i++) await run();
  const startedAt = performance.now();
  for (let i = 0; i < iterations; i++) await run();
  return ((performance.now() - startedAt) * 1000) / iterations;
}

const results = new Map();

for (const client of clients) {
  const database = await createDatabase(client);
  await database.movies.insertMany(movies);

  for (const scenario of scenarios) {
    const micros = await measure(scenario.iterations, () => scenario.run(client, database));
    results.set(`${scenario.name}|${client}`, micros);
  }

  await database.close();
}

const format = (micros) =>
  micros >= 1000 ? `${(micros / 1000).toFixed(2)} ms` : `${micros.toFixed(1)} µs`;

console.log(`Node ${process.version}, ${movies.length} filmes, média por operação\n`);
console.log('| Operação | SQL puro | Kysely | Kysely / SQL |');
console.log('| --- | ---: | ---: | ---: |');
for (const { name } of scenarios) {
  const sql = results.get(`${name}|sql`);
  const kysely = results.get(`${name}|kysely`);
  console.log(`| ${name} | ${format(sql)} | ${format(kysely)} | ${(kysely / sql).toFixed(1)}x |`);
}
