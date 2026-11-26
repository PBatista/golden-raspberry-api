import { existsSync, readFileSync } from 'node:fs';

const coverageFile = 'coverage/coverage-summary.json';
const junitFile = 'reports/junit.xml';

const metrics = [
  ['Linhas', 'lines'],
  ['Instruções', 'statements'],
  ['Funções', 'functions'],
  ['Branches', 'branches'],
];

const lines = ['## Relatório de testes', ''];

if (existsSync(junitFile)) {
  const xml = readFileSync(junitFile, 'utf8');
  const attribute = (name) =>
    Number(xml.match(new RegExp(`<testsuites[^>]*\\s${name}="(\\d+)"`))?.[1] ?? 0);
  const total = attribute('tests');
  const failed = attribute('failures') + attribute('errors');
  const skipped = attribute('skipped');

  lines.push(
    '| Testes | Passaram | Falharam | Ignorados |',
    '| ---: | ---: | ---: | ---: |',
    `| ${total} | ${total - failed - skipped} | ${failed} | ${skipped} |`,
    '',
  );
}

if (existsSync(coverageFile)) {
  const { total } = JSON.parse(readFileSync(coverageFile, 'utf8'));

  lines.push(
    '### Cobertura de código',
    '',
    '| Métrica | Cobertura | Cobertos / total |',
    '| --- | ---: | ---: |',
    ...metrics.map(([label, key]) => {
      const { pct, covered, total: count } = total[key];
      return `| ${label} | ${pct}% | ${covered} / ${count} |`;
    }),
    '',
    'Mínimo exigido pelo `vitest.config.ts`: 90% em cada métrica.',
  );
}

console.log(lines.join('\n'));
