# Prints do manual (`/ajuda`)

Este documento descreve como regenerar os 12 PNGs usados pelo manual de uso
em `/ajuda` (`src/lib/help.ts` → `src/components/HelpManual.tsx`). As imagens
ficam versionadas em `public/docs/screens/` e são servidas pelo próprio app.

> **Regra de ouro:** os prints usam **apenas** os dados de exemplo de
> `prisma/seed.ts`. Nunca capture o banco da família/produção. Os números do
> seed (salários de R$ 8.500,00 e R$ 6.200,00, aluguel de R$ 2.500,00 etc.)
> são fictícios e podem aparecer nas imagens sem risco.

## 1. Segurança: banco dedicado e vazio

Use um PostgreSQL **dedicado e vazio** para a documentação (ex.:
`finfam_docs`). O script `scripts/acceptance-env.ts` resolve o banco por
`TEST_DATABASE_URL` e **cai para `DATABASE_URL` quando ela não existe** — por
isso exporte `TEST_DATABASE_URL` antes de qualquer comando neste procedimento.

```bash
# Exemplo com um container descartável (ajuste porta/credenciais)
docker run --rm --name finfam-docs-db \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=finfam_docs \
  -p 55432:5432 -d postgres:16

export TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:55432/finfam_docs?schema=public"
```

Nunca aponte `TEST_DATABASE_URL`/`DATABASE_URL` para o banco real. Se a URL
apontar para um host de produção, **pare**.

## 2. Ambiente

Credenciais fictícias de documentação (não reutilize as da família):

```bash
export FINFAM_USER="familia"
export FINFAM_PASS="docs-only"
export FINFAM_SESSION_SECRET="docs-only-secret"
```

Prepare o banco (migrations + seed) e gere/suba o build:

```bash
npm run acceptance:prepare                # migrations + seed no banco dedicado
npm run build
npx tsx scripts/acceptance-env.ts serve --no-build --port 3411
# aguarde: "App pronto para o roteiro: http://127.0.0.1:3411"
```

Alternativa: `npm run acceptance:serve -- --no-build` (o script escolhe uma
porta livre) ou `npm run acceptance:serve -- --port 3411` (faz build antes).
Mantenha o servidor em primeiro plano e encerre com Ctrl+C ao final.

## 3. O que o seed cria

`prisma/seed.ts` (idempotente no mesmo mês) cria:

- 2 entradas fixas (Salário e Salário cônjuge);
- 3 saídas fixas (Aluguel, Energia e Internet);
- 1 cartão (Cartão principal);
- 2 gastos avulsos (Mercado e Farmácia, pagos);
- 1 compra no cartão (Supermercado, 1 parcela);
- 5 snapshots (4 meses fechados + o mês corrente).

`ShoppingItem` **não** é criado: `/compras` é capturada no estado vazio de
propósito, mostrando o convite para adicionar o primeiro item. Não insira
dados reais nem itens de compras antes de capturar.

## 4. Browser, viewport e tema

Use o Chrome DevTools do ambiente, em um **contexto isolado** (sem cookies ou
`localStorage` antigos):

- Desktop: viewport **1440×900**, DPR **1**;
- Mobile: viewport **390×844**, DPR **1**, `mobile` + `touch`;
- Tema padrão **Neon 8-bit** (não troque tema nem cor de destaque; não grave
  `localStorage` de tema/acento);
- `prefers-reduced-motion: reduce` para evitar capturas no meio das animações;
- aguarde o conteúdo real da tela (ex.: `Evolução dos meses`, `Antes de
  começar`, `Sua lista de compras está vazia`) antes de fotografar — evite
  capturar skeletons.

## 5. Procedimento

1. Abra `http://127.0.0.1:3411/login` em um contexto isolado e capture
   `login.png` com o formulário vazio.
2. Autentique com as credenciais fictícias. Pelo próprio navegador, um
   `fetch` para `POST /api/auth/login` com `{"user":"familia","pass":"docs-only"}`
   grava o cookie de sessão e dispensa preencher o formulário.
3. Para cada rota, navegue, aguarde o conteúdo e capture com `filePath`
   relativo a `public/docs/screens/`:

| Rota/estado | Arquivo | Viewport |
| --- | --- | --- |
| `/login` deslogado, formulário vazio | `login.png` | 1440×900 |
| `/` ciclo corrente com seed | `dashboard.png` | 1440×900 |
| `/entradas` com seed | `entradas.png` | 1440×900 |
| `/saidas` com seed | `saidas.png` | 1440×900 |
| `/gastos` com seed | `gastos.png` | 1440×900 |
| `/compras` vazio no seed | `compras.png` | 1440×900 |
| `/cartoes` com seed | `cartoes.png` | 1440×900 |
| `/historico` com seed | `historico.png` | 1440×900 |
| `/configuracoes` com seed | `configuracoes.png` | 1440×900 |
| `/ajuda` topo (índice + primeiras seções) | `ajuda.png` | 1440×900 |
| `/offline` | `offline.png` | 1440×900 |
| `/ajuda` no celular | `ajuda-mobile.png` | 390×844 |

Com o Chrome DevTools MCP:

```js
// desktop
await tools["chrome-devtools"].emulate({
  pageId,
  viewport: "1440x900x1",
  prefersReducedMotion: "reduce",
});
await tools["chrome-devtools"].take_screenshot({
  pageId,
  filePath: "public/docs/screens/dashboard.png",
});
// mobile, ao final
await tools["chrome-devtools"].emulate({
  pageId,
  viewport: "390x844x1,mobile,touch",
});
```

`ajuda.png` é capturada com a rolagem posicionada no índice do manual, para
mostrar o índice e o início da primeira seção. `ajuda-mobile.png` também é
capturada com a rolagem no `#indice-manual`, comprovando em 390×844 que o
índice quebra em linhas e que não há rolagem horizontal.

## 6. Validação

```bash
file public/docs/screens/*.png     # tipo e dimensões (1440x900 / 390x844)
ls -lh public/docs/screens
npx vitest run src/lib/help.test.ts # cada src existe e tem assinatura PNG
```

O teste `src/lib/help.test.ts` verifica que cada `screenshot.src` de
`src/lib/help.ts`:

- começa com `/docs/screens/` e termina em `.png`;
- tem `alt`, `width` e `height` válidos e nenhum `http://`/`https://`;
- corresponde a um arquivo existente com assinatura PNG
  (`89 50 4E 47 0D 0A 1A 0A`).

Antes de commitar, **revise cada imagem** e confirme que não há nome, valor
ou qualquer informação real da família. Encerre o servidor (Ctrl+C) e o
container do banco ao terminar.

## 7. Atualização

Se uma tela mudar de layout, rótulos ou dados do seed:

1. Recapture **todos** os prints no mesmo mês, tema e viewport — misturar
   meses/temas deixa o manual inconsistente;
2. Atualize `alt`/`caption` em `src/lib/help.ts` quando o conteúdo visual
   mudar (o texto do print deve descrever o recorte real);
3. Rode `npx vitest run src/lib/help.test.ts` e o gate completo
   (`npm run typecheck && npm run lint && npm test && npm run build`);
4. Atualize este documento se o procedimento ou a tabela de arquivos mudar.
