# Golden Raspberry API

API REST com os indicados e vencedores da categoria **Pior Filme** do Golden Raspberry Awards.
A documentação completa dos endpoints, regras de cálculo e formato do CSV está no **Swagger**:
`http://localhost:3000/docs`.

## Requisitos

- Node.js 22.13 ou mais novo (testado no 24)
- npm

Nenhum banco precisa ser instalado: a aplicação usa o SQLite embutido no Node.js (`node:sqlite`), só em memória. Não há dependências nativas para compilar.

## Rodar o projeto

```bash
npm ci
npm start
```

- API: `http://localhost:3000/producers/intervals`
- Swagger: `http://localhost:3000/docs`

### Usar outro CSV

O CSV é lido ao iniciar. Por padrão é `data/Movielist.csv`; para usar outro arquivo, informe
`CSV_PATH` (e, se quiser, `PORT`):

```bash
CSV_PATH=/caminho/filmes.csv PORT=8080 npm start
```

No PowerShell:

```powershell
$env:CSV_PATH = "C:\caminho\filmes.csv"; npm start
```

## Rodar os testes

```bash
npm test
```

São só testes de integração: cada um sobe a aplicação lendo um CSV real (o da proposta ou um dos
cenários em `test/fixtures`) e consulta a API por HTTP. O comando falha se a cobertura ficar abaixo
de 90%; o relatório HTML fica em `coverage/index.html`.

Verificação completa (tipos, lint, formatação e testes):

```bash
npm run check
```

## Estrutura

```
src/
  main.ts            ponto de entrada
  server.ts          lê o CSV, carrega o banco e sobe o HTTP
  app.ts             rotas, Swagger e tratamento de erros
  config.ts          PORT e CSV_PATH
  database.ts        SQLite em memória e schema
  movies/            leitura do CSV, repositório e rotas de filmes
  producers/         repositório, cálculo dos intervalos e rota
  http/              erros e middlewares
  docs/openapi.ts    contrato OpenAPI exibido no Swagger
test/
  fixtures/          CSVs de cenário (empates, vários produtores, 3+ vitórias...)
```

## Uso de IA

O registro das interações com o agente está em [`docs/ai-log.md`](docs/ai-log.md).
