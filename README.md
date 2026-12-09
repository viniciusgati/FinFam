# FinFam

PWA de controle financeiro residencial. A família consulta, em um tablet ou
dashboard, **quanto ainda dá para gastar no mês** — sem exibir valores, apenas
**percentuais** — com a cor de fundo variando do verde ao vermelho conforme a
situação dos gastos.

## Visão geral

- Entradas fixas (salários) e saídas fixas (contas).
- Entradas avulsas (venda de algo, saldo que sobrou), por data.
- Gastos avulsos (lançamentos do dia a dia).
- Cartão de crédito: compras e faturas contam como saída.
- Dashboard com **% da renda consumida**, **dias para o fim do ciclo** e um
  feedback comparativo com os últimos meses (ex.: _"Estão melhores que os
  últimos 4 meses"_).
- Autenticação simples por variáveis de ambiente (`FINFAM_USER` / `FINFAM_PASS`).

## Stack

- **Next.js 15** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS v4** para o dashboard
- **Prisma ORM** + **PostgreSQL**
- **PWA** via manifest + service worker (instalável no tablet)
- **Vitest** para testes unitários e de integração
- Sessão via cookie `httpOnly` assinado com **jose**

Detalhes de arquitetura e regras em [`docs/`](./docs):

- [`docs/SPEC.md`](./docs/SPEC.md) — especificação funcional
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — arquitetura técnica
- [`docs/PRINTS_AJUDA.md`](./docs/PRINTS_AJUDA.md) — como regenerar os prints
  do manual de uso em `/ajuda`

## Como rodar

Pré-requisitos: Node.js 20+ e um PostgreSQL acessível.

Do zero, em 5 comandos:

```bash
# 1. instalar dependências
npm install

# 2. configurar variáveis de ambiente
cp .env.example .env
# edite .env com DATABASE_URL e credenciais FINFAM_*

# 3. criar o schema (9 tabelas + enum PaymentMethod)
npm run db:migrate

# 4. popular dados de exemplo (5 snapshots: 4 meses fechados + mês corrente)
npm run db:seed

# 5. desenvolvimento
npm run dev
# abra http://localhost:3000 e autentique com FINFAM_USER / FINFAM_PASS
```

**O que observar após cada comando:**

| Comando | O que confere |
| --- | --- |
| `npm install` | termina com exit 0, sem erro de resolução de pacotes |
| `npm run db:migrate` | exit 0; na 1ª execução imprime `The following migration(s) have been applied:` com o nome da migration (ex.: `20261006121852_init`) e fecha com `Your database is now in sync with your schema.`; `SELECT to_regclass('public.monthly_snapshots')` retorna valor não nulo e as 9 tabelas (`incomes`, `variable_incomes`, `fixed_expenses`, `credit_cards`, `variable_expenses`, `card_purchases`, `monthly_snapshots`, `app_settings`, `monthly_reviews`) existem — reexecutar é seguro: com tudo aplicado também termina exit 0 sem alterar o banco, imprimindo `Already in sync, no schema change or pending migration was found.` |
| `npm run db:seed` | exit 0 e a saída termina com **`Seed concluído.`**; `SELECT count(*) FROM monthly_snapshots` = **5** e `SELECT "monthKey" FROM monthly_snapshots ORDER BY "monthKey";` lista o mês corrente + os 4 anteriores contíguos (sem buracos), com `incomes` = 2, `fixed_expenses` = 3, `credit_cards` = 1, `variable_expenses` = 2, `card_purchases` = 1 |
| `npm run dev` | a tela `/` autenticada responde 200 e a faixa de feedback traz o **comparativo com os 4 meses fechados do seed**, com o `%` do mês e o fundo colorido — nunca mais "Ainda não há histórico suficiente.". O texto da faixa segue a regra de projeção da SPEC §4.3 (`dashboardView` compara o **% projetado** do mês com os meses fechados): em 06/10/2026, com o seed, o observado foi **"Estão piores que os últimos 4 meses."** (ritmo projetado ≈ 120% > 33–37% dos meses fechados) — perto do fim do mês, com o mesmo seed, a mensagem vira "Estão melhores que os últimos 4 meses.". Com o banco **migrado sem seed**, `/` também responde 200 e mostra o estado vazio desenhado ("Sem dados ainda" + CTA de cadastro), sem tela de erro |

> **Dados de exemplo:** o seed popula rendas, contas, cartão e gastos de
> exemplo. Ele é **idempotente no mesmo mês** — reexecutar não duplica nem
> apaga nada (cada linha é atualizada pela sua chave natural). Para **apagar
> tudo** e recomeçar use `npm run db:seed -- --reset`, que é o único caminho
> destrutivo e imprime `Banco reiniciado com dados de exemplo. Seed concluído.`

### Snapshots do histórico (`db:snapshots`)

Os `monthly_snapshots` são a **memória recalculável** dos meses fechados: um mês
anterior ao corrente vira snapshot na primeira escrita/leitura do mês seguinte
(gancho no Prisma + rede de segurança de leitura — sem cron), com as **mesmas
regras do dashboard** (vigência dos itens fixos e competência da fatura do
cartão). A partir daí o dashboard de mês fechado e o `/historico` leem só o
snapshot — e qualquer lançamento novo/editado/excluído **recalcula a janela
automática de 12 meses**, mantendo o histórico espelhado no dado real.

- Meses sem movimentação não geram snapshot; se receberem um lançamento
  retroativo, a captura seguinte os cria. Um mês que **fica** sem movimentação
  tem o snapshot removido no recálculo.
- O recálculo automático cobre os últimos 12 meses. Para meses mais antigos,
  corrija explicitamente com `--force`:

```bash
npm run db:snapshots                        # cria os ausentes dos últimos 60 meses
npm run db:snapshots -- --force             # recalcula os últimos 4 meses
npm run db:snapshots -- --force --month 2026-09   # recalcula um mês específico
npm run db:snapshots -- --months 12         # backfill de 12 meses
```

O histórico é retido por tempo indeterminado (alvo: ≥ 5 anos). Capturas
anteriores à série diária (ou dados de seed antigos) caem no cálculo ao vivo no
dashboard até um `--force` enriquecê-las.

**O que conferir na saída:** uma linha por situação (`Snapshots criados`,
`Snapshots recalculados`, `Mantidos`, `Sem movimentação (sem snapshot)`,
`Removidos (ficaram sem movimentação)`) e o total gravado no fim.

## Se algo falhar

| Erro (código do Prisma) | O que fazer |
| --- | --- |
| `P1001` — *Can't reach database server* | o PostgreSQL não respondeu: confira o servidor e a `DATABASE_URL` no `.env` (host, porta, banco) e rode o comando de novo |
| `P2021` — *The table ... does not exist* | as migrations ainda não foram aplicadas: rode `npm run db:migrate` e repita `npm run db:seed` |
| `db:seed` antes do `db:migrate` | a saída **não** contém `Seed concluído.` e o exit é ≠ 0 — rode `npm run db:migrate` e repita o seed |

`npm run db:deploy` aplica as mesmas migrations em produção (`prisma migrate
deploy`), sem o passo interativo do `db:migrate`; com tudo já aplicado imprime
`No pending migrations to apply.` e termina exit 0.

## Scripts

| Script | Descrição |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run start` | inicia o build de produção |
| `npm run typecheck` | checagem de tipos (`tsc --noEmit`) |
| `npm run lint` | análise estática com ESLint (`eslint .`) |
| `npm test` | testes unitários (Vitest); não executa `*.integration.test.ts` |
| `npm run test:integration` | testes de integração contra um PostgreSQL de teste (`TEST_DATABASE_URL`) |
| CI | gate e integração rodam a cada push/PR em `.github/workflows/ci.yml` |
| `npm run db:migrate` | cria/aplica migrations em dev (`prisma/migrations/`) |
| `npm run db:deploy` | aplica migrations em produção |
| `npm run db:seed` | popula o banco com dados de exemplo (idempotente no mesmo mês) |
| `npm run db:seed -- --reset` | **apaga tudo** e recria os dados de exemplo |
| `npm run db:snapshots` | captura os snapshots dos meses fechados (cria ausentes; `--force` recalcula um mês) |
| `npm run db:studio` | Prisma Studio |
| `npm run acceptance:prepare` | aplica migrations + seed no PostgreSQL de aceite (`TEST_DATABASE_URL` com fallback `DATABASE_URL`) |
| `npm run acceptance:serve` | build + `next start` numa porta livre, validando `/login` (200) e o redirect da rota protegida |

### Testes de integração

Os testes unitários (`npm test`) rodam offline e não tocam o banco. Já as
suítes `*.integration.test.ts` usam um PostgreSQL **dedicado de teste** apontado
por `TEST_DATABASE_URL` (nunca SQLite) e são executadas por:

```bash
TEST_DATABASE_URL="postgresql://user:pass@host:5432/finfam_test?schema=public" \
  npm run test:integration
```

Sem `TEST_DATABASE_URL`, `npm run test:integration` **falha com uma mensagem
explícita** (não pula em silêncio); `npm test` simplesmente ignora os arquivos
`*.integration.test.ts`. O helper `src/test/integration.ts` conecta via Prisma e
expõe `resetDatabase()`/`truncateAllTables()` para limpar as tabelas entre os
casos.

### Ambiente de aceite ponta a ponta

O aceite no browser real usa o **mesmo PostgreSQL de teste** (nunca mocks) e as
credenciais da família. Os comandos abaixo orquestram migrations, seed, build e
`next start` sem novas dependências:

```bash
export TEST_DATABASE_URL="postgresql://user:pass@host:5432/finfam_test?schema=public"
export FINFAM_USER="familia"
export FINFAM_PASS="senha-de-teste"
export FINFAM_SESSION_SECRET="segredo-de-teste"

npm run acceptance:prepare        # migrations + seed (falha se não houver URL)
npm run acceptance:serve          # build + start numa porta livre + validação
# ou, para reaproveitar um build já feito:
npx tsx scripts/acceptance-env.ts serve --no-build
```

Saídas esperadas do `serve`:

```text
Banco de aceite (TEST_DATABASE_URL): postgresql://user:***@host:5432/finfam_test?schema=public
Autenticação: FINFAM_USER=definida, FINFAM_PASS=definida, FINFAM_SESSION_SECRET=definida
PASS GET /login -> 200
PASS GET /gastos (sem sessão) -> 302 /login
App pronto para o roteiro: http://127.0.0.1:<porta>
```

O script nunca imprime senha/segredo: a URL sai mascarada e as variáveis
`FINFAM_*` aparecem apenas como `definida`/`ausente`. Opções úteis: `--port N`
(porta fixa), `--no-build` (reaproveita `.next`) e `--check-only` (valida e
encerra). Sem `TEST_DATABASE_URL`, o script cai para `DATABASE_URL`; sem nenhuma
das duas, falha com uma mensagem explícita.

## Variáveis de ambiente

Veja [`.env.example`](./.env.example). Principais:

- `DATABASE_URL` — conexão PostgreSQL.
- `TEST_DATABASE_URL` — conexão PostgreSQL dedicada às suítes de integração
  (`npm run test:integration`); opcional, apenas para testes.
- `FINFAM_USER` / `FINFAM_PASS` — credenciais de acesso da família.
- `FINFAM_SESSION_SECRET` — segredo para assinar o cookie de sessão.

## Deploy no Railway

O deploy usa o **Nixpacks padrão** do Railway, configurado pelo
[`railway.json`](./railway.json) e pelo [`nixpacks.toml`](./nixpacks.toml)
versionados na raiz — não há Dockerfile. As migrations do Prisma são
aplicadas **no momento do start**, encadeadas em
`npx prisma migrate deploy && npm run start` (o Nixpacks não tem fase de
release). A porta vem do próprio Railway (`PORT`) e o `next start` do
Next 15 respeita `process.env.PORT`.

O `startCommand` é executado dentro de um shell (`/bin/sh -c "..."`) porque
o serviço é construído a partir de uma imagem (Nixpacks): sem o shell o
Railway roda o comando em forma de `exec`, que não interpreta `&&`. Envolver
o encadeamento no `sh -c` garante que a migration rode **antes** de subir o
`next start` e mantém o processo vivo.

### Banco de dados no Railway (`DATABASE_URL`)

A aplicação fala com o PostgreSQL **exclusivamente** por `DATABASE_URL`:

- `prisma/schema.prisma` declara `datasource db { url = env("DATABASE_URL") }`.
- `src/lib/db.ts` instancia o `PrismaClient` sem URL própria em produção, então
  o cliente lê `DATABASE_URL` do ambiente.
- Não existe host/porta/senha embutidos no código; `localhost:5432` aparece
  apenas no `.env.example`, para desenvolvimento local.

A rede privada do Railway (`*.railway.internal`) **não existe durante o
build** — só em runtime. Por isso o build (`npm run build` → `next build`)
não pode e não deve abrir conexão com o banco: as páginas que leem dados usam
`export const dynamic = "force-dynamic"` e as migrations acontecem no start.
Se algum passo de build tentar conectar no Postgres, o sintoma típico é
`Error: P1001: Can't reach database server at postgres.railway.internal:5432`.

Para o serviço web enxergar o banco, a variável precisa ser **vinculada** na
aba *Variables* do serviço da aplicação (passo 3 abaixo):
`DATABASE_URL=${{Postgres.DATABASE_URL}}`. Sem essa referência o Prisma
aborta com `Environment variable not found: DATABASE_URL`.

### Correção do build de produção (Tailwind v4)

O build no Railway quebrava em duas camadas encadeadas:

1. `Cannot find module '@tailwindcss/postcss'` — o `postcss.config.mjs`
   referencia esse plugin, que estava em `devDependencies`; o install de
   produção (`NODE_ENV=production`) não instala devDependencies.
2. `Cannot find native binding` de `@tailwindcss/oxide` — bug do npm com
   dependências opcionais por plataforma
   ([npm/cli#4828](https://github.com/npm/cli/issues/4828)): o binário
   `@tailwindcss/oxide-linux-x64-gnu` não era materializado no `node_modules`
   do container.

Correções aplicadas:

- `tailwindcss` e `@tailwindcss/postcss` foram movidos para
  `dependencies`, ficando disponíveis mesmo num install só de produção.
- `@tailwindcss/oxide-linux-x64-gnu` foi declarado explicitamente em
  `optionalDependencies`, contornando o bug de optional deps e garantindo o
  binário nativo no Linux x64 (glibc).
- `nixpacks.toml` fixa o Node 22 (o oxide exige `node >= 20`) e o install
  determinístico com `npm ci --include=dev` (o `next build` também precisa
  das devDependencies de tipo/lint).
- O `command` redundante (duplicando `buildCommand`) foi removido do
  `railway.json`.
- O `startCommand` foi envolvido em `/bin/sh -c "..."` para que o
  encadeamento `prisma migrate deploy && next start` seja interpretado por um
  shell (serviços Nixpacks/imagem rodam o comando em forma de `exec`) e o
  campo inválido `restartPolicy` (o correto é `restartPolicyType`) foi
  removido.

Verificação local do build de produção (mesmo caminho do Railway):

```bash
npm ci
NODE_ENV=production npm run build   # deve terminar com exit 0 e gerar .next/
```

Evidência do build verde (branch `autoia/task-222`, Linux x64):

```text
$ NODE_ENV=production npm run build
   ▲ Next.js 15.5.27
 ✓ Compiled successfully in 1476ms
 ✓ Generating static pages (12/12)
...
$ echo $?
0
$ cat .next/BUILD_ID
cTXYzw-qcy8vrbONpx4ME
```

### Passo a passo

1. **Criar o projeto** — `railway login` e depois `railway init` (ou
   "New Project" na UI do Railway, apontando para este repositório).
2. **Adicionar o PostgreSQL** — `railway add --database postgres` (ou
   "New" → "Database" → "PostgreSQL" na UI). O Railway provisiona o banco e
   cria a variável `DATABASE_URL` no serviço do banco.
3. **Vincular `DATABASE_URL` ao serviço da aplicação** — na aba "Variables"
   do serviço web, use "Add Variable" → "Reference" (ou cadastre
   `DATABASE_URL=${{Postgres.DATABASE_URL}}`, trocando `Postgres` pelo nome do
   serviço de banco) para importar a variável do serviço PostgreSQL. A
   aplicação não usa `POSTGRES_URL`/`PGHOST`: o Prisma lê **só** `DATABASE_URL`.
4. **Definir as variáveis da tabela abaixo** — pela aba "Variables" da UI ou
   `railway variables --set FINFAM_USER=... --set FINFAM_PASS=... --set FINFAM_SESSION_SECRET=... --set NODE_ENV=production`.
5. **Deploy** — `railway up` (ou "Deploy" na UI). O build executa
   `npm run build`; o start aplica as migrations e sobe o Next. Acesse
   `https://finfam.example.up.railway.app` — responde em HTTP em até 30s
   (sem sessão, `/` redireciona para `/login` com **302**; com sessão
   válida, `/` responde **200**).
6. **Seed (opcional)** — `railway run npm run db:seed` ou `npm run db:seed`
   local; a família também pode começar com o estado vazio.

### Variáveis de ambiente no Railway

| Variável | Obrigatória | Valor sugerido / placeholder |
| --- | --- | --- |
| `DATABASE_URL` | Obrigatória | injetada automaticamente pela vinculação do serviço PostgreSQL do Railway |
| `FINFAM_USER` | Obrigatória | `familia` |
| `FINFAM_PASS` | Obrigatória | `sua-senha` |
| `FINFAM_SESSION_SECRET` | Obrigatória | `gere-um-segredo-longo-e-aleatorio` (ex.: `openssl rand -hex 64`) |
| `NODE_ENV` | Obrigatória em produção | `production` |
| `FINFAM_TIME_ZONE` | Opcional | `America/Sao_Paulo` (default quando ausente/inválida) |
| `TEST_DATABASE_URL` | Não usar em produção | `postgresql://user:pass@host:5432/finfam_test?schema=public` — apenas para `npm run test:integration` local |

Observações:

- **Migrations no start:** cada deploy/restart roda
  `npx prisma migrate deploy` antes de `npm run start`; é idempotente (sem
  pendência imprime `No pending migrations to apply.` e termina exit 0).
- **Snapshots de meses fechados:** a captura acontece sozinha (primeira
  escrita/leitura do mês seguinte) e não precisa de cron nem de passo no deploy.
  `railway run npm run db:snapshots` fica para **backfill** de meses antigos ou
  para **corrigir** um mês após ajustar dados (`--force --month AAAA-MM`). Veja
  [Snapshots do histórico](#snapshots-do-histórico-dbsnapshots).
- **Seed opcional:** `npm run db:seed` popula dados de exemplo; em produção
  pode ser pulado (`railway run npm run db:seed` quando quiser).
- **`PORT`** é definida pelo próprio Railway; não é preciso configurar.

#### Troubleshooting de banco (`DATABASE_URL`)

| Erro no log | Causa | Correção |
| --- | --- | --- |
| `Environment variable not found: DATABASE_URL` | o serviço web não recebeu a variável | referencie `DATABASE_URL=${{Postgres.DATABASE_URL}}` na aba *Variables* do serviço web |
| `P1001: Can't reach database server at ...` | o host é privado (`*.railway.internal`) e não está acessível (ex.: banco em outro ambiente/projeto, ou alguma etapa de build tentando conectar) | mantenha as migrations no start (nunca no build) e confirme que banco e app estão no mesmo projeto/ambiente |
| `P1001` com `localhost:5432` | alguém colou o valor do `.env.example` (dev local) como `DATABASE_URL` no Railway | use a referência ao serviço PostgreSQL, não o `localhost` |

## Status

Fundação de dados pronta: `prisma/migrations/` versionada (9 tabelas + enum
`PaymentMethod`), seed idempotente com histórico de 5 meses contíguos (4
fechados + mês corrente) e o dashboard exibindo o feedback comparativo com a
regra de projeção da SPEC §4.3. Também entregues: CRUD de entradas (fixas e
avulsas — venda/saldo, por data), de saídas fixas, de gastos avulsos e de
cartões/compras (com competência de fatura), shell de navegação interna e os
estados vazio/erro/carregando do dashboard. As entradas avulsas contam na
renda do mês e no orçamento do ciclo. `npm test` e `npm run typecheck` verdes.
Falta apenas a tela `/historico` (hoje placeholder) — ver `docs/SPEC.md`.
