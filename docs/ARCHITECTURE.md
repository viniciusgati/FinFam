# FinFam — Arquitetura técnica

## Visão de camadas

```
┌─────────────────────────────────────────────────────────┐
│  Navegador (tablet/celular/desktop) — PWA                │
│  React 19 · App Router · Tailwind · manifest + SW        │
└───────────────┬─────────────────────────────────────────┘
                │ fetch / cookies httpOnly
┌───────────────▼─────────────────────────────────────────┐
│  Next.js 15 (server)                                     │
│  ├─ middleware.ts      → protege rotas                    │
│  ├─ app/api/**         → rotas HTTP (auth, finanças, IA)  │
│  ├─ lib/session.ts     → assinatura/validação do cookie   │
│  ├─ lib/auth.ts        → valida credenciais (env)         │
│  ├─ lib/*              → lógica pura do domínio           │
│  └─ lib/db.ts          → PrismaClient (singleton)         │
└───────────────┬─────────────────────────────────────────┘
                │ Prisma
┌───────────────▼─────────────────────────────────────────┐
│  PostgreSQL                                              │
└─────────────────────────────────────────────────────────┘
```

## Decisões

| Decisão | Motivo |
| --- | --- |
| Next.js fullstack (front + API no mesmo app) | Um único deploy, rotas de API prontas, bom suporte a PWA. |
| TypeScript | Segurança de tipos no domínio financeiro. |
| Prisma + PostgreSQL | Migrations versionadas, tipos gerados, banco definido no `AGENTS.md`. |
| Valores em centavos (`Int`) | Evita imprecisão de float. |
| Lógica financeira pura em `lib/finance.ts` | Testável sem banco/rede (Vitest). |
| Cookie de sessão assinado com `jose` | Simples, stateless, funciona no edge (middleware). |
| Autenticação por env (`FINFAM_USER`/`FINFAM_PASS`) | Requisito explícito; um único login familiar. |
| PWA manual (manifest + SW) | Evita dependência extra e incompatibilidades de versão. |
| Tokens de status + primitivos em `src/components/ui` + Inter via `next/font` | Consistência visual sem biblioteca de UI; fonte self-hosted funciona offline. |
| Tema claro/escuro por classe `dark` (script de bootstrap sem flash) | Preferência da família (Sistema/Claro/Escuro) persistida no dispositivo; tokens únicos servem aos dois temas. |

## Estrutura de pastas

```
.
├── docs/                       # especificação, arquitetura e análises
├── prisma/
│   ├── schema.prisma           # modelo de dados
│   ├── migrations/             # migrations versionadas
│   ├── seed.ts                 # dados de exemplo (npm run db:seed)
│   └── snapshots.ts            # snapshots de apoio (npm run db:snapshots)
├── public/
│   ├── manifest.webmanifest    # PWA
│   ├── sw.js                   # service worker
│   ├── docs/screens/           # prints do manual de /ajuda (PNG do seed)
│   └── icons/                  # ícones (scripts/generate-icons.mjs)
├── scripts/                    # utilitários (generate-icons, acceptance-env)
├── src/
│   ├── middleware.ts           # proteção de rotas (edge)
│   ├── app/
│   │   ├── layout.tsx          # shell HTML
│   │   ├── globals.css         # Tailwind
│   │   ├── login/page.tsx      # tela de login
│   │   ├── offline/page.tsx    # fallback offline do PWA
│   │   ├── (app)/              # área autenticada (route group; layout com AppShell)
│   │   │   ├── page.tsx        # dashboard
│   │   │   ├── gastos/         # saídas variáveis
│   │   │   ├── entradas/       # rendas
│   │   │   ├── cartoes/        # cartões e faturas
│   │   │   ├── compras/        # lista de compras
│   │   │   ├── historico/      # snapshots e comparação de meses
│   │   │   ├── configuracoes/  # settings da família
│   │   │   └── ajuda/          # manual de uso + glossário
│   │   └── api/
│   │       ├── auth/{login,logout}/
│   │       ├── ai/{period-analysis,month-review,purchase-simulator}/
│   │       ├── incomes/  variable-incomes/  fixed-expenses/  variable-expenses/
│   │       ├── credit-cards/  card-purchases/  card-invoices/
│   │       └── reserve/  settings/  shopping-items/  export/
│   ├── components/
│   │   ├── ui/                 # primitivos de design (Card, Badge, Button, FeedbackBanner)
│   │   ├── HelpManual.tsx      # manual de /ajuda (índice, seções, prints e glossário)
│   │   ├── useMonthNavigation.ts  # estado da troca de mês (idle/pending/stalled)
│   │   ├── MonthNavStatus.tsx  # status acessível + "Tentar novamente"

│   │   └── *.tsx               # componentes de UI (cada um com *.test.ts de render)
│   ├── lib/                    # regras de negócio puras; módulo novo = *.test.ts ao lado
│   │   ├── db.ts  env.ts  theme.ts  time.ts        # infra comum (fuso, env, tema)
│   │   ├── month-navigation.ts                     # decisão de alvo/fase da troca de mês (puro)
│   │   ├── auth.ts  session.ts                     # sessão (server e edge-safe)
│   │   ├── help.ts  glossary.ts                    # conteúdo puro do manual e do glossário
│   │   ├── finance.ts  cycle.ts  card-cycle*.ts  dashboard*.ts …  # cálculos de dashboard/ciclo/riscos por cartão
│   │   ├── period-analysis*.ts  snapshot*.ts …     # diagnóstico de período e histórico
│   │   ├── count-up.ts         # easing da animação de contagem (puro, testado)
│   │   ├── values-visibility.ts # estado/rótulo/ícone do botão de olho (puro, testado)
│   │   ├── ai/                 # DeepSeek: fact sheets anônimos + validação Zod
│   │   └── shopping/           # fonte de preço da lista de compras
│   └── test/
│       └── integration.ts      # requireTestDatabase() + resetDatabase() das suítes de integração
├── .env.example
├── next.config.ts
├── package.json
├── tsconfig.json
├── eslint.config.mjs
├── vitest.config.ts            # suíte unitária
└── vitest.integration.config.ts # suíte de integração (PostgreSQL de teste)
```

## Fluxo de autenticação

1. `POST /api/auth/login` recebe `{ user, pass }`.
2. `lib/auth.ts` compara com `FINFAM_USER`/`FINFAM_PASS` usando comparação de
   tempo constante (`crypto.timingSafeEqual`).
3. Em caso de sucesso, assina um JWT (HS256, `FINFAM_SESSION_SECRET`) e grava no
   cookie `finfam_session` (`httpOnly`, `sameSite=lax`, `secure` em produção).
4. `middleware.ts` valida o cookie em rotas protegidas e redireciona para
   `/login` quando inválido.

## Lógica do dashboard

Implementada em `src/lib/finance.ts` como funções puras:

- `computeFinanceStatus(input)` → percentual consumido, ritmo, dias restantes,
  nível e cor.
- `heatColor(ratio)` → cor HSL interpolada verde→vermelho.
- `hasComparisonData(month)` → mês válido para comparação (entrada **e**
  saída); `MIN_COMPARISON_MONTHS = 2` é o mínimo de meses válidos.
- `compareWithHistory(current, previous[])` → mensagem comparativa; sem
  histórico suficiente (menos de 2 meses válidos): "Ainda não há histórico
  suficiente.". A filtragem de meses inválidos é de quem monta a lista
  (`src/lib/dashboard.ts` filtra os snapshots com `hasComparisonData`).

Entrada resumida (`FinanceInput`): renda, saídas fixas, gastos avulsos, faturas
e data de referência. O percentual nunca é persistido; é sempre calculado.

### Navegação de mês (idle → pending → stalled)

A troca de mês do dashboard (`MonthNavigation`) e do histórico (`MonthSelector`)
usa o hook cliente `src/components/useMonthNavigation.ts` e a decisão pura em
`src/lib/month-navigation.ts`:

- `monthNavRequest` traduz o mês exibido para a chave `?mes` (aplicando
  `queryMonthShift`) e devolve `null` para mês vazio, mês já confirmado ou mês
  que já está em voo — é o dedupe do duplo clique. O `pendingMonth` fica em
  `useState` **e** em `useRef`, então o segundo clique é barrado antes do
  re-render.
- `monthNavPhase` deriva a fase de `pendingMonth` + `monthKey` (confirmado pelo
  servidor) + `stalled`: `idle` (sem pedido ou já confirmado), `pending` (em
  voo) e `stalled` (watchdog de `MONTH_NAV_TIMEOUT_MS = 10 s`).
- O hook chama `router.push` **direto**, sem `useTransition`/`startTransition`:
  aninhar a navegação numa transition pode deixar `isPending` preso para sempre
  quando o Next deduplica o `router.push` (vercel/next.js#86055).
- `MonthNavStatus` mostra "Atualizando o mês…" em `pending` e, em `stalled`, o
  alerta com "Tentar novamente" (que refaz o push do mês em voo). O conteúdo
  (`children`) é sempre renderizado; o `DashboardSkeleton` fica só no
  `src/app/(app)/loading.tsx` da primeira carga.

### Privacidade dos valores em R$ (Home)

- `src/components/ValuesVisibility.tsx` (`"use client"`) é o provider do estado
  `hidden`, que abre em `true` e **não usa** `useEffect`/`localStorage`/cookie —
  o HTML do servidor e o primeiro paint são idênticos (sem flash de valor real).
  O default export mantém o `useState` e delega o markup à camada
  apresentacional exportada `ValuesVisibilityShell` (`hidden` + `onToggle`), que
  renderiza um wrapper com `data-values-hidden`, uma barra `flex justify-end`
  com o botão de olho (`aria-label`/`title` "Mostrar valores" ↔ "Ocultar
  valores", `aria-pressed` coerente) e os filhos.
- A decisão de estado do botão é **pura**: `src/lib/values-visibility.ts`
  expõe `toggleHidden(hidden)` (próximo estado) e
  `valuesVisibilityView(hidden)` (label, `pressed`, `dataValuesHidden` e ícone),
  testados com valores exatos. O componente consome essa view e o clique usa
  `setHidden(toggleHidden)` (forma funcional, sem estado obsoleto). O contexto
  (`ValuesVisibilityContext`) e o tipo do valor também são exportados para testar
  consumidores isolados (ex.: `MoneyText` revelado).
- Os dois estados da shell (oculto e revelado) são cobertos por
  `ValuesVisibility.test.ts` via `renderToStaticMarkup`, incluindo `MoneyText`
  mostrando o valor real quando revelado e mascarado quando oculto. Os SVGs
  expõem `data-icon="eye"` (olho aberto) e `data-icon="eye-off"` (olho cortado)
  para a asserção da troca de ícone; a fiação do clique (`onClick={onToggle}` e
  `setHidden(toggleHidden)`) é verificada no fonte.
- **Limitação de prova**: o HTML estático não expõe o listener; sem runner de
  DOM (o projeto usa `environment: "node"`), o vínculo literal `onClick` →
  `toggleHidden` não é simulado. A cobertura vem da função pura testada e do
  render da shell em ambos os estados.
- `src/components/MoneyText.tsx` (`"use client"`) consome
  `useValuesVisibility()` e aplica `maskCurrencyText` (de `src/lib/money.ts`)
  quando oculto; sem provider o default é `hidden: false` (mostra o texto real,
  preservando os testes de card isolado).
- `maskCurrencyText` troca cada `R$ <número>` formatado por
  `MASKED_CURRENCY = "R$ ****"` (aceita `\u00a0` e sinal negativo), preservando
  percentuais e o restante do texto; é idempotente.
- Só as **strings monetárias** são envolvidas em `MoneyText`; view models puros
  e cálculos não mudaram. `src/app/(app)/page.tsx` envolve o
  `<MonthNavigation>` em `<ValuesVisibility>` (acima do seletor de mês, para o
  estado sobreviver à troca de ciclo e o botão não sumir no loading).
- **Limitação**: o mascaramento é visual. Os valores reais continuam no payload
  RSC/HTML-fonte e em `aria-label` de barras/gráficos (`role="img"`); esconder
  isso exigiria tornar esses elementos client-aware (fora do escopo).

## Análise de período

`src/lib/period-analysis.ts` é o motor **puro** do diagnóstico do período.
Recebe snapshots fechados, o ciclo corrente,
transações cruas, contas fixas, entradas, cartões e — opcionalmente — reserva e
metas, e devolve seis dimensões estruturadas:

- **Fluxo**: renda, consumo, sobra, taxa de poupança, média/mediana e tendência.
- **Ritmo**: gasto variável no mesmo dia do ciclo vs. a mediana dos anteriores.
- **Composição**: fixas/variáveis/cartão, categorias, desvios e sem categoria.
- **Compromissos**: custo fixo, vencimentos, parcelas futuras e limite do cartão.
- **Comportamento**: merchants, ticket/frequência, recorrência e compras atípicas.
- **Qualidade**: categorização, crédito sem cartão, buracos e confiança da base.

Nenhuma função acessa banco, rede ou relógio; a IA, quando entrar, recebe o
resultado pronto e apenas narra/prioriza. A reserva confirmada
(`ReserveSnapshot`) e as metas ainda não existem no schema — os campos ficam
nulos/vazios até a migration, e `buildPeriodAnalysis` nunca lança para dados
vazios. O cenário do seed está coberto em `period-analysis.test.ts`.

`loadPeriodAnalysis` (`period-analysis-data.ts`) monta o
diagnóstico do **ciclo corrente** a partir dos dados já carregados
(`loadCycleDashboardData`) + lançamentos crus da janela de comparação; falha de
leitura apenas esconde o card. O motor, a rota e o `PeriodDiagnosisCard`
continuam disponíveis, mas **não são mais renderizados na Home** — a zona
"Explorar" saiu da composição do dashboard (revisão de produto, SPEC §4.13).
Os textos exatos ficam em `period-analysis-view.ts` e são testados sem DOM.

A reserva de emergência é confirmada em `reserve_snapshots` (um saldo por mês,
`POST /api/reserve`) e entra no diagnóstico como cobertura/gap/reconciliação. O
card mostra o texto e o formulário `ReserveSnapshotForm`; `0` é um saldo válido.

A narrativa por IA é opcional e sob demanda: `POST /api/ai/period-analysis`
carrega o ciclo corrente, monta o **fact sheet anônimo**
(`src/lib/ai/period-narrative.ts`) e chama a DeepSeek em modo JSON. A resposta
é validada por Zod e por `factId`; sem chave/em falha, a rota devolve a
narrativa determinística local (`source: "local"`). Nomes de estabelecimentos,
descrições, contas fixas e metas nunca entram no prompt.

## Sistema de design (UI)

- **Temas**: base **clara** com tokens do Tailwind v4; tema escuro via classe
  `dark` no `<html>` e **tema de acento** via atributo `data-theme`, ambos
  aplicados antes do primeiro paint por `THEME_BOOTSTRAP_SCRIPT`
  (`src/lib/theme.ts`, funções puras + script). O seletor
  **Sistema/Claro/Escuro** é o `ThemeToggle` e o seletor de acento é o
  `AccentToggle` (**Neon 8-bit** padrão, Índigo/Violeta/Rosa/Petróleo,
  `ACCENT_OPTIONS`); ambos persistidos em `localStorage`
  (`THEME_STORAGE_KEY`/`ACCENT_STORAGE_KEY`) e exibidos em `/configuracoes`;
  com "Sistema", acompanha o media query do SO. O sufixo `dark:` do Tailwind
  funciona por classe (`@custom-variant dark`). `color-scheme` e o
  `themeColor` do viewport são declarados para os dois temas.
- **Neon 8-bit (`data-theme="cyber"`)**: skin **escura completa** (ignora o
  modo claro/escuro) com fundo roxo quase preto, primário rosa-choque
  (`#ff2a6d`), status em neon (verde `#39ff14`, âmbar, rosa, ciano), fonte
  pixel `Press Start 2P` (`--font-pixel`, next/font) nos `h1–h4`, no `%` do
  herói (classe `pixel`) e na marca; escala de raio zerada (cantos
  quadrados), fundo com grade CRT + scanlines (`background-image` no
  `[data-theme="cyber"] body`) e glow neon nos cards
  (`[data-theme="cyber"] section.shadow-sm`). Os status seguem semânticos e o
  degradê do herói é mantido.
- **Escala de raio (cantos)**: centralizada em tokens do `@theme`
  (`--radius-lg` 10px, `--radius-xl` 14px, `--radius-2xl` 20px) — os
  utilitários `rounded-lg`/`rounded-xl`/`rounded-2xl` leem esses tokens,
  então afinar o "quão redondo" o app é é uma mudança de um único lugar em
  `globals.css` (o tema `cyber` zera os três). Elementos minúsculos (swatches
  de legenda, topo das barras do histórico) e os chips/badges em
  `rounded-full` ficam fora da escala de propósito.
- **Tokens de status**: `ok/atenção/crítico/info` declarados no `@theme`
  (`--color-status-*`) e sobrescritos no `.dark`. Textos de status usam
  `text-status-*` (funciona nos dois temas); todos os painéis de
  erro/sucesso/alerta usam `border-status-*/30 + bg-status-*/10` — não há mais
  painéis escuros fixos (`bg-*-950`) no app. Os semáforos das tabelas
  (`ItemTable`), as barras de progresso (`SavingsGoalCard`, `HistoryView`) e
  as barras/marcadores do gráfico de consumo (`DailyConsumptionChart`) leem os
  mesmos tokens (`bg-status-*`/`var(--color-status-*)`); a única cor crua
  restante é o destaque de "hoje" do gráfico (`#059669`, constante deliberada
  que precisa contrastar com as demais barras nos dois temas) e a paleta
  categórica do `CategoryBreakdownCard` (matizes distintas por categoria, sem
  semântica de status).
- **Token de acento primário**: `--color-primary` (e hover/active/soft/contrast)
  declarado no `@theme` e sobrescrito por bloco `[data-theme="…"]`
  (Indigo/Violeta/Rosa/Petróleo) e por `.dark`/`.dark[data-theme]` (variantes
  claras para contraste, com `--color-primary-contrast` escuro nos acentos
  claros do tema escuro); o tema `cyber` sobrescreve a skin inteira (ver
  acima). Ações, foco, seleção e links usam
  `bg-primary`/`text-primary`/`ring-primary`/`border-primary`, separando o
  acento (ação) do verde de status (sucesso/ok) — os temas de acento **nunca**
  tocam os tokens de status, então o verde→vermelho do dashboard tem o mesmo
  significado em todos. Paleta de superfícies/bordas/textos em **neutros
  quentes** (stone) nos temas claros/escuros; o brilho ambiente do
  `.dark body` usa `color-mix` com `var(--color-primary)`, acompanhando o
  acento escolhido.
- **Primitivos** (`src/components/ui/`): `Card` (variantes surface/raised/flat),
  `Badge` (tons de status), `Button` (primary/secondary/ghost/danger,
  `type` sempre informado), `LinkButton` (âncora CTA com a mesma aparência e
  tamanhos do `Button` — elimina âncoras com classes soltas),
  `FeedbackBanner` (o **painel único de feedback** de erro/sucesso/info do
  app: erro = `role="alert"` + `aria-live="assertive"`; ok/info =
  `role="status"` + `aria-live="polite"`; borda/fundo nos tokens de status
  `border-status-*/30 + bg-status-*/10` — mesma aparência em qualquer tela e
  nos dois temas) e `field.ts` (classes compartilhadas dos campos: `fieldClass`
  com fonte **16px** — evita o zoom automático do iOS ao focar —, alvo de
  toque `py-2.5`, foco por anel e `fieldErrorClass` para as mensagens de
  erro). Componentes novos preferem os primitivos a classes soltas; já os
  usam `AppShell`, `SettingsForm`, `InstallAppButton`, todos os CRUDs
  (`GastosManager`, `FixedItemsManager`, `ExtraIncomesManager`,
  `ShoppingItemsManager`, `CreditCardsManager`), os formulários rápidos
  (`QuickExpenseCard`, `QuickCardAdjustmentCard`, `ReserveSnapshotForm`,
  `InvoiceImportPanel`) e o `PurchaseSimulator` — formulários usam
  `fieldClass`/`fieldErrorClass` e feedback usa `FeedbackBanner`, sem classes
  soltas repetidas.
- **Foco**: um único tom de anel em todo o app (`focus-visible:ring-primary`,
  visível nos dois temas); estados inválidos de campo usam o token
  `border-status-danger` (nunca vermelhos crus). Ações destrutivas primárias
  usam a variante `danger` do `Button` (texto claro no tema claro e
  `dark:text-stone-950` no escuro, para contraste no fundo claro do token).
- **Alvos de toque**: botões de ícone das tabelas (`RowIconButton`) têm padding
  maior no celular (`p-2.5`) do que no desktop (`sm:p-2`); chips de filtro e
  botões de linha seguem ~36–44px de altura. O modal (`AppModal`) faz **gestão
  de foco**: foco inicial no painel, Tab preso entre os elementos do diálogo e
  foco devolvido ao elemento que abriu.
- **Tipografia e marca**: Inter variable via `next/font` (self-hosted, funciona
  offline), exposta como `--font-sans` no `<html>` e usada pelo body;
  números grandes mantêm `tabular-nums`. A marca `BrandMark` — a **moeda com
  coração** (círculo na cor do acento com um coração recortado no centro em
  `fill-rule="evenodd"`, que deixa o fundo transparecer; sempre
  `aria-hidden`) — aparece no login, na barra do celular e no trilho
  lateral; os ícones do PWA rasterizam o mesmo desenho (ladrilho índigo +
  moeda branca + coração em índigo) a partir de `public/icons/icon.svg`
  (`npm run icons`, sharp em devDependencies).
- **Microinterações**: o `%` do herói usa `CountUp` (cliente; animação rAF com
  `countUpProgress`, função pura testada; o SSR renderiza o valor final);
  a barra de progresso anima a largura via CSS; os cards das zonas entram em
  **cascata** (`[data-zone] > *` + `@keyframes finfam-enter`), os skeletons
  usam **shimmer** (`.shimmer`) e a troca de tema transiciona superfícies e
  textos (`body { transition }`). Os gatilhos das Ações (lançar/ajustar)
  elevam no hover (`-translate-y-0.5` + sombra). Tudo desligado em
  `prefers-reduced-motion` (`motion-reduce` e media query).
- **Navegação mobile**: barra inferior fixa com os 4 atalhos de `MOBILE_TABS`
  (`src/lib/navigation.ts`) + botão "Mais" que abre o menu completo em tela
  cheia (`#app-menu`). A aba ativa ganha **pill** (`bg-primary/15`) e a
  **versão sólida** do ícone (`NAV_ICONS_FILLED`, `NavIcons.tsx` — detalhes
  recortados com `fill-rule="evenodd"`). `AppShell` centra o conteúdo em
  `max-w-6xl` e reserva `pb-28` para a barra.

## Banco de dados

- Migrations versionadas com Prisma (`prisma/migrations`).
- Scripts: `npm run db:migrate` (dev), `npm run db:deploy` (prod),
  `npm run db:seed` (dados de exemplo), `npm run db:snapshots` (snapshots de
  apoio) e `npm run db:studio`.
- `DATABASE_URL` obrigatória no `.env`.

## Testes

- Suíte unitária (**Vitest**, `vitest.config.ts`): funções puras, rotas de API
  com Prisma mockado e componentes com `renderToStaticMarkup`. O mapa completo
  ("onde cada teste mora") está em `AGENTS.md`. Os testes de manual são
  estruturais: `src/lib/help.test.ts` valida invariantes e a existência/assinatura
  PNG de cada print; `src/components/HelpManual.test.ts` valida a renderização
  (índice, âncoras, `figure`/`figcaption`, glossário e ausência de URLs externas).
- Suíte de integração (`vitest.integration.config.ts`): roda contra PostgreSQL
  de teste real via `TEST_DATABASE_URL`, com os helpers de
  `src/test/integration.ts` (`requireTestDatabase()`/`resetDatabase()`).
  `*.integration.test.ts` não entra no `npm test`.
- Proibições: snapshot testing e `new Date()`/`Date.now()` reais (injete
  `now`/`referenceDate`).

## Build e execução

```bash
npm install
npm run dev          # desenvolvimento
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm test             # unitários (não inclui *.integration.test.ts)
npm run build        # next build
npm run start        # produção
```

Integração (PostgreSQL de teste):

```bash
TEST_DATABASE_URL="postgresql://user:pass@host:5432/finfam_test" npm run test:integration
```
