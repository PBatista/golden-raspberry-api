# Golden Raspberry API

API REST (nível 2 de Richardson) com os indicados e vencedores da categoria **Pior Filme** do
Golden Raspberry Awards. Ao iniciar, lê um CSV, grava os dados num SQLite em memória e expõe os
produtores com o menor e o maior intervalo entre dois prêmios consecutivos.

A documentação dos endpoints, das regras de cálculo, do formato do CSV e de todos os códigos de
resposta está no **Swagger**: `http://localhost:3000/docs`.

## Requisitos

- Node.js 22.16 ou mais novo (o CI roda no 22 e no 24)
- npm

Nenhum banco precisa ser instalado: a aplicação usa o SQLite embutido no Node.js (`node:sqlite`),
só em memória. Não há dependências nativas para compilar.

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
| `PORT`      | `3000`               | Porta HTTP (0 a 65535)                             |
| `DB_CLIENT` | `kysely`             | Acesso ao banco: `kysely` (query builder) ou `sql` |

```bash
CSV_PATH=/caminho/filmes.csv DB_CLIENT=sql npm start
```

No PowerShell:

```powershell
$env:CSV_PATH = "C:\caminho\filmes.csv"; $env:DB_CLIENT = "sql"; npm start
```

## Rodar os testes

```bash
npm test
```

São só testes de integração, como pede o enunciado: cada teste sobe a aplicação lendo um CSV real (o
da proposta ou um dos cenários em `test/fixtures`) e consulta a API por HTTP. A suíte inteira roda
duas vezes, uma com cada `DB_CLIENT`, e falha se a cobertura de código ficar abaixo de 90%.

| Comando           | O que faz                                             |
| ----------------- | ----------------------------------------------------- |
| `npm test`        | Testes de integração com cobertura (mínimo de 90%)    |
| `npm run check`   | Tipos, lint, formatação e testes: o mesmo que o CI    |
| `npm run test:ci` | Testes gerando os relatórios LCOV, Cobertura e JUnit  |
| `npm run bench`   | Compara o desempenho das duas implementações de banco |

Cenários cobertos pelos CSVs de teste: empates no mínimo e no máximo, vários produtores por filme
(`,`, `and`, `, and`), produtor com 3 ou mais vitórias, só `winner = yes`, dois prêmios no mesmo ano,
linhas repetidas, BOM/CRLF/linhas vazias/colunas fora de ordem, aspas, linhas com campos faltando,
CSV vazio ou só com cabeçalho, ano ou título inválidos, texto com SQL malicioso.

## Arquitetura

```
HTTP (Express)          rotas, validação de parâmetros, códigos de resposta
   │
Serviço                 regra de negócio: intervalos mínimo e máximo
   │
Interfaces              MovieRepository, ProducerRepository (no domínio)
   │
Implementações          database/kysely  ou  database/sql   (escolhida por DB_CLIENT)
   │
SQLite em memória       node:sqlite
```

O cálculo dos intervalos fica no `ProducerService`: o repositório devolve as vitórias ordenadas por
produtor e ano, e o serviço percorre a lista uma vez (O(n)), comparando cada vitória com a anterior
do mesmo produtor e guardando todos os empates de menor e maior intervalo.

```
src/
  main.ts              ponto de entrada
  server.ts            lê o CSV, carrega o banco e sobe o HTTP
  app.ts               rotas, Swagger e tratamento de erros
  config.ts            PORT, CSV_PATH e DB_CLIENT, com validação
  movies/              modelo, interface do repositório, leitura do CSV e rotas de filmes
  producers/           modelo, interface do repositório, cálculo dos intervalos e rota
  database/
    database.ts        escolhe a implementação pelo DB_CLIENT
    kysely/            schema e repositórios com Kysely
    sql/               schema e repositórios com SQL puro
  http/                erros e middlewares
  docs/openapi.ts      contrato OpenAPI exibido no Swagger
test/                  testes de integração e CSVs de cenário
scripts/               resumo dos relatórios (CI) e benchmark
```

## Acesso ao banco: SQL puro e Kysely

A aplicação tem **duas implementações completas** do acesso ao banco, atrás das mesmas interfaces.
As rotas e o serviço não sabem qual está em uso, e a mesma suíte de testes roda nas duas, garantindo
respostas idênticas.

### Por que as duas

- **Mostrar as duas formas mais comuns de falar com o banco** num projeto Node.js, com o mesmo
  resultado, para comparar legibilidade, segurança de tipos e desempenho em código real.
- **Provar que a arquitetura isola o banco:** trocar a forma de acesso é trocar uma variável de
  ambiente, sem tocar em rota, serviço ou teste.
- **Na prática, os dois convivem bem:** query builder como padrão e SQL escrito à mão nos pontos
  em que desempenho ou recursos específicos do banco importam. A interface permite escolher a
  implementação por repositório.

Para quem vem do .NET, a comparação mais próxima é **Dapper (SQL puro) × LINQ/SqlKata (Kysely)**.
O Kysely não é um ORM como o Entity Framework: não rastreia entidades nem carrega relações sozinho.
Cada chamada gera exatamente uma consulta SQL, previsível.

### A mesma consulta nas duas formas

Vitórias de cada produtor, ordenadas, usadas no cálculo dos intervalos:

```ts
// database/sql/producer.repository.ts
this.db
  .prepare(
    `SELECT p.name AS producer, m.year
       FROM movie m
       JOIN movie_producer mp ON mp.movie_id = m.id
       JOIN producer p ON p.id = mp.producer_id
      WHERE m.winner = 1
      ORDER BY p.name, m.year`,
  )
  .all();
```

```ts
// database/kysely/producer.repository.ts
this.db
  .selectFrom('movie')
  .innerJoin('movie_producer', 'movie_producer.movie_id', 'movie.id')
  .innerJoin('producer', 'producer.id', 'movie_producer.producer_id')
  .select(['producer.name as producer', 'movie.year'])
  .where('movie.winner', '=', 1)
  .orderBy('producer.name')
  .orderBy('movie.year')
  .execute();
```

O Kysely gera o mesmo SQL. A diferença é que nomes de tabela e coluna, tipos dos valores e o
formato do resultado (`{ producer: string; year: number }[]`) são conferidos pelo compilador.

Outras diferenças que aparecem no código:

| Ponto                    | SQL puro                                                   | Kysely                                                            |
| ------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------- |
| Criação das tabelas      | `CREATE TABLE` em texto                                    | `db.schema.createTable().addColumn()...`, sem SQL em texto        |
| Filtros opcionais        | Monta o `WHERE` concatenando trechos fixos                 | `.$if(condição, query => query.where(...))`                       |
| Produtores de cada filme | Subconsulta com `json_group_array` (uma consulta)          | Segunda consulta filtrada por subquery + `Map.groupBy` em memória |
| Upsert                   | `ON CONFLICT ... DO UPDATE` em texto                       | `.onConflict(c => c.columns([...]).doUpdateSet(...))`             |
| Resultado                | Convertido com `as` (o compilador confia no desenvolvedor) | Tipado a partir do schema (`Tables`)                              |

### Comparação

| Critério                      | SQL puro                                                    | Kysely                                                                             |
| ----------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Erro de digitação em coluna   | Só aparece ao executar (os testes pegam)                    | Erro de compilação, no editor                                                      |
| Renomear uma coluna           | Buscar e trocar texto em várias strings                     | O compilador aponta todos os lugares                                               |
| Injeção de SQL                | Seguro com parâmetros (`?`, `@nome`); depende de disciplina | Parametrizado por padrão; concatenar exige `sql.raw` explícito                     |
| Recursos específicos do banco | Uso direto (`json_group_array`, CTE, janela)                | Disponíveis, alguns pelo helper `sql`                                              |
| Trocar de banco               | Reescrever o SQL específico do SQLite                       | Trocar o dialeto (Postgres, MySQL, SQL Server) e ajustar pouco                     |
| Leitura por quem só sabe SQL  | Imediata, o DBA revisa direto                               | Fluente, mas exige conhecer a API                                                  |
| Dependências                  | Nenhuma além do Node                                        | `kysely` (sem dependências próprias) + adaptador de 15 linhas para o `node:sqlite` |
| Desempenho                    | Menor custo por consulta                                    | Custo extra de montar e compilar a consulta a cada chamada (ver abaixo)            |

### Desempenho medido

`npm run bench` executa cada operação milhares de vezes direto nos repositórios (sem HTTP) e mostra a
média. Resultado no Node 24, com o CSV da proposta (206 filmes):

| Operação                                  | SQL puro |  Kysely | Kysely / SQL |
| ----------------------------------------- | -------: | ------: | -----------: |
| Carga do CSV (cria o banco e insere tudo) |   2,5 ms | 14,5 ms |         5,7x |
| `GET /producers/intervals`                |    61 µs |   77 µs |         1,3x |
| `GET /movies` (todos)                     |   500 µs |  476 µs |         1,0x |
| `GET /movies?winner=true&year=1990`       |    18 µs |   57 µs |         3,2x |
| `GET /movies/{id}`                        |    14 µs |   40 µs |         2,9x |

Como ler esses números:

- **Por consulta, o Kysely custa de 20 a 40 µs a mais.** Esse é o tempo de montar a árvore da
  consulta, compilar o SQL e passar pelas camadas assíncronas do driver. Numa requisição HTTP real,
  que leva milissegundos, a diferença some.
- **Na carga, o Kysely é cerca de 6 vezes mais lento** porque faz um `await` e uma compilação por
  linha inserida. Mesmo assim são 15 ms, uma vez só, na inicialização.
- **Em `GET /movies` (todos) os dois empatam:** com muitos registros, o custo é ler e serializar os
  dados, não montar a consulta.
- **Se um caminho do Kysely ficar crítico,** dá para compilar a consulta uma vez (`.compile()`) e só
  executá-la depois, ou inserir em lote. Ou usar a implementação SQL só naquele repositório.

### Nomenclatura

- **Banco em `snake_case` e no singular** (`movie`, `producer`, `movie_producer`, `movie_id`),
  convenção comum em SQL. **Código em `camelCase`** (`movieId`, `previousWin`). A conversão é
  explícita nos dois lados: `AS producer` no SQL, `'movie_producer.movie_id as movieId'` no Kysely.
  No Kysely, o tipo `Tables` em `database/kysely/schema.ts` descreve o banco; um nome errado não
  compila.
- **Interfaces no domínio** (`movies/movie.ts`, `producers/producer.ts`): `MovieRepository` e
  `ProducerRepository` dizem o que a aplicação precisa, não como o banco faz.
- **Implementações com o prefixo da tecnologia:** `SqlMovieRepository`, `KyselyMovieRepository`, em
  `database/sql/` e `database/kysely/`, com os mesmos nomes de arquivo (`movie.repository.ts`,
  `producer.repository.ts`) para facilitar comparar lado a lado.
- **Métodos curtos e iguais nas duas:** `insertMany`, `findAll`, `findById`, `findWins`.

### Quando escolher cada uma

- **Kysely:** equipe maior, muitos filtros dinâmicos, schema que muda com frequência ou chance de
  trocar de banco. A segurança de tipos evita erros que só apareceriam em produção.
- **SQL puro:** consultas críticas de desempenho, recursos muito específicos do banco, ou quando o
  DBA precisa revisar exatamente o que roda.
- **Para outra tecnologia** (Prisma, Drizzle, Postgres): basta criar `database/<nome>/` com as duas
  interfaces e registrar em `database/database.ts`. A suíte de testes passa a valer para ela também,
  adicionando um projeto no `vitest.config.ts`.

## Validações, segurança e concorrência

- **Parâmetros:** `winner` só aceita `true`/`false`; `year` e `id` só inteiros positivos dentro do
  limite seguro. Fora disso, `400` com a mensagem do problema. Todos os códigos estão no Swagger.
- **Injeção de SQL:** todas as consultas são parametrizadas nas duas implementações. Há testes com
  SQL malicioso no CSV e na URL.
- **Concorrência:** o `node:sqlite` é síncrono, então cada consulta roda inteira sem ser
  interrompida por outra requisição; o Kysely usa uma única conexão sobre o mesmo driver. O CSV é
  carregado por inteiro, numa transação, antes de o servidor aceitar conexões, e os dados não mudam
  depois. Por isso nenhuma requisição vê estado parcial. Há teste com 100 requisições simultâneas.
- **Se a API passar a gravar dados:** no Kysely, a conexão é compartilhada e o driver de SQLite não
  enfileira transações. Uma transação com `await` no meio deixaria outras requisições entrarem nela;
  seria preciso uma fila (mutex) em volta das transações ou um banco com pool de conexões.
- **Inicialização:** configuração ou CSV inválidos impedem a API de subir, com a mensagem do
  problema. Se algo falha depois de criar o banco, ele é fechado.
- **Cabeçalhos:** `X-Content-Type-Options: nosniff` e sem `X-Powered-By`.

## CI e relatórios

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda em todo push e pull request,
no Node 22 e 24: instalação limpa, tipos, lint, formatação, build e testes com cobertura. O resumo
de testes e cobertura aparece na página da execução, e os relatórios ficam como artefato.

Os relatórios usam formatos que as ferramentas de mercado leem sem adaptação:

| Arquivo                           | Formato         | Lido por                                          |
| --------------------------------- | --------------- | ------------------------------------------------- |
| `coverage/lcov.info`              | LCOV            | SonarQube/SonarCloud, Codecov, Coveralls          |
| `coverage/cobertura-coverage.xml` | Cobertura XML   | Azure DevOps, GitLab, Jenkins                     |
| `coverage/coverage-summary.json`  | JSON (Istanbul) | Scripts e badges (`npm run report` gera o resumo) |
| `coverage/index.html`             | HTML            | Navegador                                         |
| `reports/junit.xml`               | JUnit XML       | GitHub, GitLab, Azure DevOps, Jenkins             |

Exemplo com SonarQube: `sonar-project.properties` já aponta para o `lcov.info`. O job `sonar` do CI
fica desligado; para ligar, crie a variável `SONAR_ENABLED=true` e os segredos `SONAR_TOKEN` e
`SONAR_HOST_URL` no repositório.

## Uso de IA

O projeto foi feito com um agente de código (Claude Code). O registro das interações, com os
pedidos, as decisões e o que foi verificado em cada etapa, está em
[`docs/ai-log.md`](docs/ai-log.md).
