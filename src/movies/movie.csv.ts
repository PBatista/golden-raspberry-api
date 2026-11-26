import { readFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import type { NewMovie } from './movie.js';

const columns = ['year', 'title', 'studios', 'producers', 'winner'] as const;

type Row = Record<(typeof columns)[number], string>;

const separator = /\s*,\s*(?:and\s+)?|\s+and\s+/i;

export async function readMovies(path: string): Promise<NewMovie[]> {
  const rows = parse<Row>(await readFile(path, 'utf8'), {
    delimiter: ';',
    bom: true,
    columns: (header: string[]) => header.map((column) => column.trim().toLowerCase()),
    skip_empty_lines: true,
    skip_records_with_empty_values: true,
    relax_column_count: true,
    relax_quotes: true,
    trim: true,
  });

  const [first] = rows;
  if (!first) return [];

  const missing = columns.filter((column) => !(column in first));
  if (missing.length > 0) {
    throw new Error(`CSV sem as colunas: ${missing.join(', ')}`);
  }

  return rows.map((row, index) => toMovie(row, index + 1));
}

function toMovie(row: Row, position: number): NewMovie {
  const title = clean(row.title);

  if (!/^\d+$/.test(row.year)) {
    throw new Error(`Ano inválido no registro ${position} do CSV: "${row.year}"`);
  }
  if (!title) {
    throw new Error(`Título vazio no registro ${position} do CSV`);
  }

  return {
    year: Number(row.year),
    title,
    studios: clean(row.studios),
    producers: splitNames(row.producers),
    winner: row.winner.toLowerCase() === 'yes',
  };
}

function splitNames(value: string): string[] {
  const names = value.split(separator).map(clean).filter(Boolean);
  return [...new Set(names)];
}

function clean(value = ''): string {
  return value.replace(/\s+/g, ' ').trim();
}
