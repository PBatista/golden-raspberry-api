# Golden Raspberry API

API REST com os indicados e vencedores da categoria **Pior Filme** do Golden Raspberry Awards.
A documentação completa dos endpoints, regras de cálculo e formato do CSV está no **Swagger**:
`http://localhost:3000/docs`.

## Requisitos

- Node.js 22.16 ou mais novo (testado no 24; o CI roda no 22 e no 24)
- npm

Nenhum banco precisa ser instalado: a aplicação usa o SQLite embutido no Node.js (`node:sqlite`), só em memória. Não há dependências nativas para compilar.

## Rodar o projeto

```bash
npm ci
npm start
```

- API: `http://localhost:3000/producers/intervals`
- Swagger: `http://localhost:3000/docs`

### Configuração

| Variável    | Padrão               | Uso                                                |
| ----------- | -------------------- | -------------------------------------------------- |
| `CSV_PATH`  | `data/Movielist.csv` | CSV lido ao iniciar                                |
| `PORT`      | `3000`               | Porta HTTP                                         |
| `DB_CLIENT` | `kysely`             | Acesso ao banco: `kysely` (query builder) ou `sql` |

```bash
CSV_PATH=/caminho/filmes.csv DB_CLIENT=sql npm start
```

No PowerShell:

```powershell
$env:CSV_PATH = "C:\caminho\filmes.csv"; $env:DB_CLIENT = "sql"; npm start
```

## Acesso ao banco: duas implementações

Os módulos `movies/` e `producers/` definem as interfaces `MovieRepository` e `ProducerRepository`.
O resto da aplicação só conhece essas interfaces; `src/database/` tem duas implementações:

| `DB_CLIENT`       | Como acessa o banco                                                                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kysely` (padrão) | [Kysely](https://kysely.dev): consultas e criação das tabelas com métodos tipados (`selectFrom().innerJoin().where().orderBy()`), sem SQL em texto. |
| `sql`             | SQL escrito à mão com `node:sqlite`, incluindo `json_group_array` para montar a lista de produtores.                                                |

Para trocar de banco ou de biblioteca basta outra implementação das duas interfaces, registrada em
`src/database/database.ts`.

## Rodar os testes

```bash
npm test
```

São só testes de integração: cada um sobe a aplicação lendo um CSV real (o da proposta ou um dos
cenários em `test/fixtures`) e consulta a API por HTTP. A suíte roda duas vezes, uma com cada
`DB_CLIENT`, e falha se a cobertura ficar abaixo de 90%.

Verificação completa (tipos, lint, formatação e testes):

```bash
npm run check
```

## CI e relatórios

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda em todo push e pull request,
no Node 22 e 24: instalação limpa, tipos, lint, formatação, build e testes com cobertura. O resumo
de testes e cobertura aparece na página da execução, e os relatórios ficam como artefato.

`npm run test:ci` gera os mesmos relatórios localmente, em formatos que as ferramentas de mercado
leem sem adaptação:

| Arquivo                           | Formato         | Lido por                                          |
| --------------------------------- | --------------- | ------------------------------------------------- |
| `coverage/lcov.info`              | LCOV            | SonarQube/SonarCloud, Codecov, Coveralls          |
| `coverage/cobertura-coverage.xml` | Cobertura XML   | Azure DevOps, GitLab, Jenkins                     |
| `coverage/coverage-summary.json`  | JSON (Istanbul) | Scripts e badges (`npm run report` gera o resumo) |
| `coverage/index.html`             | HTML            | Navegador                                         |
| `reports/junit.xml`               | JUnit XML       | GitHub, GitLab, Azure DevOps, Jenkins             |

Exemplo com SonarQube: `sonar-project.properties` já aponta para o `lcov.info`. O job `sonar` do
CI fica desligado; para ligar, crie a variável `SONAR_ENABLED=true` e os segredos `SONAR_TOKEN` e
`SONAR_HOST_URL` no repositório.

## Estrutura

```
src/
  main.ts              ponto de entrada
  server.ts            lê o CSV, carrega o banco e sobe o HTTP
  app.ts               rotas, Swagger e tratamento de erros
  config.ts            PORT, CSV_PATH e DB_CLIENT
  movies/              modelo, interface do repositório, leitura do CSV e rotas de filmes
  producers/           modelo, interface do repositório, cálculo dos intervalos e rota
  database/
    database.ts        escolhe a implementação pelo DB_CLIENT
    kysely/            schema e repositórios com Kysely
    sql/               schema e repositórios com SQL puro
  http/                erros e middlewares
  docs/openapi.ts      contrato OpenAPI exibido no Swagger
test/
  fixtures/            CSVs de cenário (empates, vários produtores, 3+ vitórias...)
scripts/report.js      resumo de testes e cobertura em Markdown (usado no CI)
```

## Uso de IA

O registro das interações com o agente está em [`docs/ai-log.md`](docs/ai-log.md).
