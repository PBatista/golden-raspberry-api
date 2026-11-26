# Registro de uso de IA

Ferramenta: **Claude Code** (agente de código da Anthropic, modelo Claude Opus 5.5), rodando no
terminal, com acesso de leitura e escrita à pasta do projeto. Eu defini o escopo, as regras e as
decisões; o agente leu o enunciado, propôs a solução, escreveu o código e os testes e rodou as
verificações. Todo o código foi revisado por mim antes do commit.

## Interações

### 1. Escopo inicial

> Montar o teste técnico em uma pasta nova. Ler antes o PDF do enunciado e o `Movielist.csv`
> (separador `;`). API REST nível 2 de Richardson em Node.js + TypeScript. Ao iniciar, ler o CSV e
> gravar num banco em memória embarcado (SQLite em memória). Endpoint com os produtores de menor e
> maior intervalo entre dois prêmios consecutivos, no formato `{min:[...], max:[...]}`. Somente
> testes de integração conferindo o resultado exato do CSV fornecido, mais casos com outros CSVs
> (empates, vários produtores por filme separados por "," e " and ", produtor com 3+ vitórias, só
> `winner=yes`). README com como rodar o projeto e os testes. O caminho do CSV deve ser
> configurável. Manter um registro das interações com o agente. Git local, sem push.

O que o agente fez:

- Leu o PDF e o CSV e conferiu o resultado esperado direto nos dados: menor intervalo
  Joel Silver (1990 → 1991), maior Matthew Vaughn (2002 → 2015).
- Propôs a stack: Express 5, better-sqlite3 (`:memory:`), csv-parse, Vitest + supertest.
- Primeira versão com o cálculo em SQL (`LAG` sobre as vitórias de cada produtor), testada com
  `curl` contra o CSV oficial.

### 2. Padrões de código

> Lembre-se dos pontos de indentação, arquitetura, simplicidade no nome, documentação apenas no
> Swagger e bem detalhada, e cobertura de testes unitários em 90% pelo menos.

O agente apontou um conflito: o enunciado pede **somente testes de integração**. Perguntou como
resolver e eu escolhi manter só integração, com a cobertura mínima de 90% travada no Vitest.

Mudanças feitas a partir daí:

- **Indentação:** `.editorconfig`, Prettier (`npm run format`) e ESLint com `typescript-eslint`;
  `.gitattributes` com LF para não variar entre Windows e Linux.
- **Arquitetura:** um módulo por recurso (`movies/`, `producers/`) com rotas → serviço →
  repositório. O cálculo dos intervalos saiu do SQL e foi para `ProducerService`: o repositório só
  devolve as vitórias ordenadas por produtor e ano, e o serviço percorre a lista uma vez (O(n)),
  guardando os empates de mínimo e máximo.
- **Nomes:** arquivos e funções curtos (`readMovies`, `findWins`, `getIntervals`, `onlyGet`) e
  rotas simples (`/producers/intervals`, `/movies`).
- **Documentação:** sem comentários no código; tudo no Swagger (`/docs`), com as regras do cálculo,
  formato do CSV, exemplos de resposta e todos os erros.
- **Testes:** 42 testes de integração; cada um sobe a aplicação com um CSV real e chama a API por
  HTTP. Cobertura de 100%.

### 3. Teste em clone limpo

O agente clonou o repositório numa pasta temporária e rodou `npm ci`. A instalação falhou: o npm
tentou compilar o `better-sqlite3` com `node-gyp`, que exige ferramentas de build na máquina. Isso
contraria o "nenhuma instalação externa" do enunciado, então o agente trocou o banco pelo
`node:sqlite`, o SQLite que já vem no Node.js (22.13+). O projeto ficou sem nenhuma dependência
nativa; os mesmos 42 testes passaram sem mudança.

### 4. Acesso ao banco sem SQL escrito à mão, mantendo o SQL

> Quero o acesso ao banco também sem SELECT ou query diretamente no código, algo mais robusto,
> mostrando na parte de db fazer via LINQ ou de outra forma, em vez de somente query (mas mantendo
> essa também). Exemplificando e mostrando outras formas de fazer. Inclusive o relatório de CI com
> a cobertura do código num padrão que passe em qualquer ferramenta (exemplo Sonar, sem instalar
> nada, apenas um exemplo).

O agente comparou as opções no ecossistema TypeScript e recomendou o **Kysely**, um query builder
tipado que é o mais parecido com LINQ (`selectFrom().innerJoin().where().orderBy()`) e que também
cria as tabelas sem SQL em texto. Drizzle e Prisma foram descartados: nenhum dos dois tem driver
para `node:sqlite`, o Prisma exige binários e arquivo de schema próprios, e o Drizzle ainda
precisaria de SQL ou de uma ferramenta de migração para criar as tabelas. O Kysely também não tem
driver para `node:sqlite`, mas aceita um adaptador de poucas linhas.

O que mudou:

- `MovieRepository` e `ProducerRepository` viraram interfaces nos módulos de domínio; o serviço e as
  rotas só dependem delas.
- `src/database/` tem duas implementações: `kysely/` (padrão) e `sql/` (a implementação
  original), escolhidas pela variável `DB_CLIENT`.
- No Kysely, a lista de produtores de cada filme vem de uma segunda consulta, filtrada pela mesma
  consulta dos filmes (subquery), e é agrupada em memória com `Map.groupBy`, no lugar do
  `json_group_array` da implementação SQL.
- Os testes rodam duas vezes (projetos `kysely` e `sql` do Vitest), garantindo respostas idênticas
  nas duas implementações: 88 testes, cobertura acima de 99%.
- CI no GitHub Actions (Node 22 e 24) com relatórios em formatos padrão: LCOV (Sonar, Codecov),
  Cobertura XML (Azure DevOps, GitLab, Jenkins), JUnit XML e resumo em Markdown na página da
  execução. Um `sonar-project.properties` de exemplo e um job `sonar` que só roda se for ligado.

### 5. Revisão das validações

> Está com todas as validações, de erro, acertos, parâmetros, código de erro, e tratativa de cada
> uma?

Em vez de responder de memória, o agente disparou contra a API os casos que ainda não estavam nos
testes e encontrou cinco falhas, todas corrigidas com testes novos (nas duas implementações):

- URL com codificação inválida (`/movies/%E0%A4%A`) respondia `500`; agora `400`.
- `/movies/9999999999` respondia `400`; agora `404` (o id é válido, só não existe). Valores acima
  do maior inteiro seguro continuam `400`.
- `OPTIONS` respondia `405`; agora `204` com `Allow: GET, HEAD, OPTIONS`.
- `PORT` inválida derrubava a API com a mensagem técnica do Node; agora a mensagem diz o que
  corrigir.
- Um título com aspas no meio (`The "Best" Movie`) impedia a API de subir; o leitor de CSV passou
  a aceitar.

O Swagger ganhou a tabela de códigos de resposta, a lista de erros na inicialização e a resposta
`500` em todas as operações. Total: 120 testes (60 em cada banco), cobertura acima de 99%.

### 6. Auditoria final: valores, tipos, injeção e concorrência

> Faça uma última rodada de todas as validações de valores, tipagens, injeção, problemas que possam
> ter, até em relação a concorrência e sync, para não ter falhas ou brechas. Depois, documentar bem
> no README por que usamos tanto SQL quanto Kysely: diferença de performance, nomenclatura, o que
> pode ajudar etc.

O que o agente verificou e o que mudou:

- **Tipagem:** ESLint passou a usar as regras com checagem de tipos (`strictTypeChecked`), que
  acusam promises soltas, `any` inseguro e uso indevido de `async`. Nenhum problema real no código
  da aplicação; os testes passaram a tipar o corpo das respostas.
- **CSV com linha curta (bug):** uma linha com menos campos que o cabeçalho derrubava a carga, com
  a mensagem errada "falta a coluna winner". Agora as colunas são validadas pelo cabeçalho (inclusive
  em CSV só com cabeçalho) e campos ausentes na linha valem vazio.
- **Ano fora do intervalo seguro:** `99999999999999999999` passava pela validação e virava número
  impreciso; agora é recusado com a indicação do registro.
- **Retrocesso quadrático na regex (ReDoS):** um campo de produtores com 40 mil espaços levava 1,2 s
  para ser separado. A normalização dos espaços antes do `split` deixou o custo linear; um teste com
  200 mil espaços garante isso.
- **Injeção:** consultas sempre parametrizadas nas duas implementações; o `WHERE` dinâmico do SQL
  só concatena trechos fixos. Testes com `'); DROP TABLE movie; --` no CSV e `1 OR 1=1` na URL.
- **Concorrência:** o `node:sqlite` é síncrono, então cada consulta roda inteira; o Kysely usa uma
  única conexão sobre o mesmo driver. A carga termina antes de o servidor aceitar conexões e os dados
  não mudam depois, então não há leitura de estado parcial. Teste com 100 requisições simultâneas.
  Ao conferir o código do Kysely 0.29, o agente viu que o driver de SQLite não enfileira
  transações; o README registra o cuidado necessário se a API passar a gravar dados.
- **Ciclo de vida:** se a carga ou o `listen` falham, o banco é fechado; o ouvinte de erro do
  `listen` é removido depois que o servidor sobe.
- **Cabeçalhos:** `X-Content-Type-Options: nosniff` em todas as respostas e sem `X-Powered-By`.
- **Desempenho:** `npm run bench` mede as duas implementações; os números estão no README.

Total: 144 testes (72 em cada banco).

## Decisões tomadas com o agente

| Tema              | Decisão                                                                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vários produtores | Separados por `,`, `and` e `, and`; o `and` precisa de espaço dos dois lados para não quebrar nomes como "Andrew Anderson".                                    |
| 3+ vitórias       | Cada vitória é comparada com a anterior; não se usa só a primeira e a última.                                                                                  |
| Empates           | Todos os intervalos iguais ao mínimo/máximo entram, ordenados por produtor e ano.                                                                              |
| Mesmo ano         | Dois filmes vencedores do mesmo produtor no mesmo ano dão intervalo 0.                                                                                         |
| Linhas repetidas  | Mesmo ano + título vira um filme só; produtor repetido no mesmo filme conta uma vez.                                                                           |
| CSV               | Cabeçalho em qualquer ordem e caixa, BOM, CRLF, linhas vazias e espaços extras aceitos; ano inválido, título vazio ou coluna faltando impedem a inicialização. |
| Banco             | `node:sqlite` em memória; tabelas `movie`, `producer` e `movie_producer`, com índices; carga numa única transação.                                             |
| Configuração      | `CSV_PATH`, `PORT` e `DB_CLIENT` por variável de ambiente.                                                                                                     |
| Acesso ao banco   | Interfaces de repositório com duas implementações (Kysely e SQL puro), testadas com a mesma suíte.                                                             |
| REST nível 2      | Recursos com substantivos, só `GET`, `405` com `Allow` para outros métodos, `400`/`404`/`500` em JSON.                                                         |

## Verificação

Rodado pelo agente antes de cada commit:

- `npm run check` (tipos, lint, formatação e testes com cobertura)
- `npm start` e chamadas reais aos endpoints e ao Swagger
- Clone limpo do repositório: `npm ci`, `npm test` e `npm start`
