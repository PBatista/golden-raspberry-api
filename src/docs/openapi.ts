const error = (...messages: string[]) => ({
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
      examples: Object.fromEntries(
        messages.map((message, index) => [
          `erro${index + 1}`,
          { summary: message, value: { error: message } },
        ]),
      ),
    },
  },
});

const methodNotAllowed = {
  description: [
    'Método diferente de `GET`, `HEAD` e `OPTIONS`. A API é somente leitura;',
    'o cabeçalho `Allow` informa os métodos aceitos. `OPTIONS` responde `204` com o mesmo cabeçalho.',
  ].join(' '),
  headers: {
    Allow: {
      description: 'Métodos aceitos no recurso.',
      schema: { type: 'string', example: 'GET, HEAD, OPTIONS' },
    },
  },
  ...error('Método POST não permitido', 'Método DELETE não permitido'),
};

const serverError = {
  description: 'Erro inesperado. A mensagem é genérica; o detalhe fica só no log do servidor.',
  ...error('Erro interno'),
};

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Golden Raspberry Awards API',
    version: '1.0.0',
    description: [
      'API REST (nível 2 de maturidade de Richardson) para consultar os indicados e vencedores da categoria',
      '**Pior Filme** do Golden Raspberry Awards.',
      '',
      '## Carga dos dados',
      '',
      'Ao iniciar, a aplicação lê o CSV indicado na variável de ambiente `CSV_PATH`',
      '(padrão `data/Movielist.csv`) e grava os filmes num banco **SQLite em memória**, embarcado na',
      'aplicação. Nada é gravado em disco e nenhuma instalação externa é necessária.',
      '',
      'O acesso ao banco tem duas implementações da mesma interface, escolhidas pela variável `DB_CLIENT`;',
      'as respostas da API são idênticas nas duas:',
      '',
      '- `kysely` (padrão): query builder tipado, sem SQL escrito à mão, inclusive na criação das tabelas.',
      '- `sql`: SQL puro com `node:sqlite`.',
      '',
      'Formato do CSV: separador `;` e cabeçalho `year;title;studios;producers;winner`',
      '(a ordem das colunas e maiúsculas/minúsculas no cabeçalho não importam).',
      '',
      '- `winner = yes` (sem diferenciar maiúsculas) marca o filme vencedor; qualquer outro valor é indicado.',
      '- `producers` aceita vários nomes separados por vírgula, `and` ou `, and` (ex.: `Allan Carr, Bo Derek and John Doe`).',
      '- Espaços extras, linhas em branco e BOM são ignorados.',
      '- Campos podem vir entre aspas (para conter `;`) e aceitam aspas no meio do texto.',
      '- Linha com menos campos que o cabeçalho: os campos que faltam são tratados como vazios.',
      '- Linhas repetidas (mesmo ano e título) viram um único filme.',
      '- Todo valor do CSV é gravado como dado (consultas parametrizadas), nunca executado.',
      '',
      '## Códigos de resposta',
      '',
      'Todo erro responde em JSON no formato `{ "error": "mensagem" }`.',
      '',
      '| Status | Quando |',
      '| --- | --- |',
      '| `200` | Consulta feita com sucesso (`GET` e `HEAD`). |',
      '| `204` | `OPTIONS`: informa os métodos aceitos no cabeçalho `Allow`. |',
      '| `400` | Parâmetro inválido (`winner`, `year`, `id`) ou URL com codificação inválida. |',
      '| `404` | Filme inexistente ou rota que não existe. |',
      '| `405` | Método diferente de `GET`, `HEAD` e `OPTIONS`, com o cabeçalho `Allow`. |',
      '| `500` | Erro inesperado; o detalhe fica só no log do servidor. |',
      '',
      '## Erros na inicialização',
      '',
      'A API não sobe, e mostra o motivo no console, quando:',
      '',
      '- o arquivo de `CSV_PATH` não existe;',
      '- falta no cabeçalho alguma das colunas obrigatórias (mesmo sem nenhuma linha de dados);',
      '- um ano não é um inteiro válido ou um título está vazio (a mensagem indica o registro);',
      '- `PORT` não é um número de 0 a 65535, ou a porta já está em uso;',
      '- `DB_CLIENT` não é `kysely` nem `sql`.',
    ].join('\n'),
  },
  tags: [
    { name: 'Produtores', description: 'Intervalos entre prêmios consecutivos dos produtores.' },
    { name: 'Filmes', description: 'Indicados e vencedores carregados do CSV.' },
  ],
  paths: {
    '/producers/intervals': {
      get: {
        tags: ['Produtores'],
        operationId: 'getProducerIntervals',
        summary: 'Produtores com o menor e o maior intervalo entre dois prêmios consecutivos',
        description: [
          'Considera somente filmes vencedores (`winner = yes`). Para cada produtor, as vitórias são',
          'ordenadas por ano e cada uma é comparada com a **imediatamente anterior**:',
          'um produtor com 3 ou mais prêmios gera um intervalo para cada par consecutivo.',
          '',
          '- `min`: todos os intervalos iguais ao menor encontrado (quem ganhou dois prêmios mais rápido).',
          '- `max`: todos os intervalos iguais ao maior encontrado.',
          '',
          'Empates entram todos na lista, ordenados por produtor e ano. Se houver um único intervalo,',
          'ele aparece em `min` e em `max`. Se nenhum produtor venceu duas vezes, as duas listas vêm vazias.',
          'Dois filmes vencedores do mesmo produtor no mesmo ano contam como intervalo `0`.',
        ].join('\n'),
        responses: {
          200: {
            description: 'Intervalos mínimo e máximo.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Intervals' },
                examples: {
                  csvOficial: {
                    summary: 'Resultado com o CSV fornecido na proposta',
                    value: {
                      min: [
                        {
                          producer: 'Joel Silver',
                          interval: 1,
                          previousWin: 1990,
                          followingWin: 1991,
                        },
                      ],
                      max: [
                        {
                          producer: 'Matthew Vaughn',
                          interval: 13,
                          previousWin: 2002,
                          followingWin: 2015,
                        },
                      ],
                    },
                  },
                  empates: {
                    summary: 'Empates no mínimo e no máximo',
                    value: {
                      min: [
                        {
                          producer: 'Producer 1',
                          interval: 1,
                          previousWin: 2008,
                          followingWin: 2009,
                        },
                        {
                          producer: 'Producer 2',
                          interval: 1,
                          previousWin: 2018,
                          followingWin: 2019,
                        },
                      ],
                      max: [
                        {
                          producer: 'Producer 1',
                          interval: 99,
                          previousWin: 1900,
                          followingWin: 1999,
                        },
                        {
                          producer: 'Producer 2',
                          interval: 99,
                          previousWin: 2000,
                          followingWin: 2099,
                        },
                      ],
                    },
                  },
                  semIntervalos: {
                    summary: 'Nenhum produtor venceu duas vezes',
                    value: { min: [], max: [] },
                  },
                },
              },
            },
          },
          405: methodNotAllowed,
          500: serverError,
        },
      },
    },
    '/movies': {
      get: {
        tags: ['Filmes'],
        operationId: 'listMovies',
        summary: 'Lista os filmes indicados',
        description:
          'Retorna os filmes do CSV ordenados por ano e pela ordem do arquivo. Os filtros podem ser combinados.',
        parameters: [
          {
            name: 'winner',
            in: 'query',
            required: false,
            description: '`true` traz só os vencedores; `false`, só os que não venceram.',
            schema: { type: 'string', enum: ['true', 'false'] },
          },
          {
            name: 'year',
            in: 'query',
            required: false,
            description: 'Ano da premiação (inteiro positivo, sem zeros à esquerda).',
            schema: { type: 'integer', minimum: 1, example: 1990 },
          },
        ],
        responses: {
          200: {
            description: 'Filmes encontrados (lista vazia quando nenhum atende aos filtros).',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Movie' } },
              },
            },
          },
          400: {
            description:
              '`winner` diferente de `true`/`false` (ou repetido), ou `year` que não é inteiro positivo.',
            ...error(
              'O parâmetro "winner" deve ser true ou false',
              'O parâmetro "year" deve ser um inteiro positivo',
            ),
          },
          405: methodNotAllowed,
          500: serverError,
        },
      },
    },
    '/movies/{id}': {
      get: {
        tags: ['Filmes'],
        operationId: 'getMovie',
        summary: 'Busca um filme pelo id',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Identificador do filme, gerado na carga do CSV.',
            schema: { type: 'integer', minimum: 1, example: 1 },
          },
        ],
        responses: {
          200: {
            description: 'Filme encontrado.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Movie' } } },
          },
          400: {
            description: 'Id que não é um inteiro positivo, ou URL com codificação inválida.',
            ...error('O parâmetro "id" deve ser um inteiro positivo', 'Requisição inválida'),
          },
          404: { description: 'Nenhum filme com esse id.', ...error('Filme 999 não encontrado') },
          405: methodNotAllowed,
          500: serverError,
        },
      },
    },
  },
  components: {
    schemas: {
      Interval: {
        type: 'object',
        required: ['producer', 'interval', 'previousWin', 'followingWin'],
        properties: {
          producer: { type: 'string', description: 'Nome do produtor.', example: 'Joel Silver' },
          interval: {
            type: 'integer',
            description: 'Anos entre os dois prêmios (`followingWin - previousWin`).',
            example: 1,
          },
          previousWin: { type: 'integer', description: 'Ano do prêmio anterior.', example: 1990 },
          followingWin: { type: 'integer', description: 'Ano do prêmio seguinte.', example: 1991 },
        },
      },
      Intervals: {
        type: 'object',
        required: ['min', 'max'],
        properties: {
          min: {
            type: 'array',
            description: 'Intervalos iguais ao menor encontrado.',
            items: { $ref: '#/components/schemas/Interval' },
          },
          max: {
            type: 'array',
            description: 'Intervalos iguais ao maior encontrado.',
            items: { $ref: '#/components/schemas/Interval' },
          },
        },
      },
      Movie: {
        type: 'object',
        required: ['id', 'year', 'title', 'studios', 'producers', 'winner'],
        properties: {
          id: { type: 'integer', example: 56 },
          year: { type: 'integer', example: 1990 },
          title: { type: 'string', example: 'The Adventures of Ford Fairlane' },
          studios: {
            type: 'string',
            description: 'Estúdios como vieram no CSV.',
            example: '20th Century Fox',
          },
          producers: {
            type: 'array',
            description: 'Produtores em ordem alfabética.',
            items: { type: 'string' },
            example: ['Joel Silver', 'Steven Perry'],
          },
          winner: { type: 'boolean', description: 'Se o filme venceu o prêmio.', example: true },
        },
      },
      Error: {
        type: 'object',
        required: ['error'],
        properties: { error: { type: 'string', description: 'Mensagem do erro.' } },
      },
    },
  },
};
