# FinFam — Especificação funcional

> Documento vivo. Serve de base para as fases de análise/implementação.
> Escopo desta versão: **apenas percentuais** no dashboard (nenhum valor em
> reais é exibido), feed­back comparativo com os últimos meses e autenticação
> simples por variáveis de ambiente.

## 1. Objetivo

Dar à família uma resposta visual e imediata para a pergunta:

> "Ainda dá para gastar este mês? Podemos sair / comprar algo ou não?"

O produto é um **PWA** pensado para um **tablet na sala**, aberto por qualquer
membro da família, com um dashboard cuja **cor de fundo vai do verde ao
vermelho** conforme a situação dos gastos do mês.

## 2. Personas e acesso

- **Família** (uso compartilhado, um único login). Não há perfis individuais
  nesta versão.
- Autenticação simples:
  - Usuário e senha vêm das variáveis de ambiente `FINFAM_USER` e `FINFAM_PASS`.
  - Sessão mantida em cookie `httpOnly`, assinado com `FINFAM_SESSION_SECRET`.
  - Rotas internas redirecionam para `/login` quando não autenticado.
  - A senha **nunca** é exibida em logs nem retornada pela API.

## 3. Conceitos de domínio

| Conceito | Descrição |
| --- | --- |
| **Entrada fixa** | Renda recorrente mensal (ex.: salário). |
| **Saída fixa** | Conta recorrente mensal (ex.: aluguel, luz, internet). |
| **Gasto avulso** | Despesa pontual, com data (ex.: mercado, farmácia). |
| **Cartão de crédito** | Meio de pagamento com data de fechamento e vencimento. |
| **Compra no cartão** | Gasto atribuído a um cartão, que pode ser parcelado. |
| **Fatura** | Soma das compras do cartão dentro de um ciclo (fechamento). |
| **Mês de competência** | Mês em que a despesa impacta o orçamento (ver §5). |
| **Item da lista de compras** | Produto a comprar, essencial ou desejável, com quantidade, preço unitário estimado e dia de inclusão. |

### 3.1 Entradas fixas

- Campos: nome, valor, dia de recebimento, vigência (início/fim), ativa.
- Somam-se para formar a **renda mensal** do mês de referência.

**Entradas avulsas** (venda de algo, saldo que sobrou no mês): descrição, valor
e data, sem recorrência nem vigência. Contam como **renda do mês da data** e
entram no **orçamento livre do ciclo** que contém a data (mesma janela dos
gastos avulsos, §4). CRUD em `/entradas` e `/api/variable-incomes`.

### 3.2 Saídas fixas

- Campos: nome, valor, dia de vencimento, categoria, vigência, ativa.
- Contam integralmente no mês de competência, independentemente do dia de
  pagamento.
- São as **obrigações fixas** do mês e as únicas subtraídas na fórmula do
  consumo disponível (§4.5). **Faturas de cartão e gastos avulsos não são
  fixas**: contam como **consumo variável** (§3.4, §4.1) e não entram na
  subtração `entradas − gastos fixos`.

### 3.3 Gastos avulsos

- Campos: descrição, valor, data, categoria, forma de pagamento, pago (sim/não).
- Gastos pagos com **cartão de crédito** entram pela **fatura** (§5.2), e não
  diretamente pelo gasto avulso.
- **Fonte de verdade da despesa de crédito:** a compra no cartão
  (`CardPurchase`) é a fonte de verdade da despesa de crédito; um gasto avulso
  (`VariableExpense`) com `paymentMethod = CREDIT` é apenas registro/anotação e
  **não** conta diretamente no orçamento — evitando dupla contagem com a fatura
  (§3.4).

### 3.4 Cartões e faturas

- Cartão: nome, limite, dia de fechamento, dia de vencimento, **cor** (hex
  `#rrggbb`; `null` = cor derivada do nome pela paleta fixa), ativo.
- Compra no cartão: descrição, valor, data da compra, categoria, cartão,
  número da parcela / total de parcelas.
- **Cálculo do mês de competência da fatura**: o fechamento é **inclusivo** —
  se `dia(data da compra) <= closingDay`, a compra entra no ciclo do **mês da
  compra**; se `dia(data da compra) > closingDay`, entra no ciclo do **mês
  seguinte**. A fatura impacta o orçamento do **mês do vencimento** dessa
  fatura (`dueDay <= closingDay` avança o vencimento em 1 mês; senão ele fica
  no mês do ciclo).
  - Ex.: compra em 10/03 com fechamento dia 20 → fatura que fecha em 20/03;
    vencimento em 05/04 → impacta **abril**.
  - Ex.: compra em 20/03 (dia do fechamento) com fechamento dia 20 → entra no
    próprio ciclo de 20/03.
  - Ex.: compra em 27/03 com fechamento dia 20 → entra no ciclo de 20/04.
- Cada parcela de uma compra parcelada é alocada à fatura do mês
  correspondente (parcela 1 no ciclo da compra; parcela `k` em `k-1` meses
  depois).
- **No dashboard** (moldura do ciclo, §4), a despesa de crédito conta pela
  **data da compra** (competência de consumo): a parcela `k` cai no ciclo da
  data da compra + `k−1` meses. A fatura **paga** dentro da janela por compras
  anteriores **não** entra no consumo — aparece só como linha informativa
  ("Faturas a pagar no ciclo"). A tela `/cartoes` continua pela competência de
  vencimento (o que vai ser pago e quando).
- Para o **consumo disponível** (§4.5), a fatura é **consumo variável**, não
  obrigação fixa: ela **não** entra na subtração `entradas − gastos fixos`.
- **Importação de fatura via CSV** (história #269): o usuário pode importar a
  fatura de um cartão a partir do CSV exportado no padrão do Nubank (formato
  `date,title,amount`, valores em pt-BR) na tela `/cartoes`. A competência alvo
  é detectada pela **maioria** das linhas do arquivo (moda; empate de linhas →
  maior soma absoluta; empate de soma → mês mais recente), aplicando as regras
  de ciclo da §3.4. Linhas da minoria discordantes têm a data ajustada em
  no mínimo para caírem na janela do ciclo detectado, preservando o valor
  original. A importação **substitui** as compras à vista (`installmentsTotal
  = 1`) da competência detectada naquele cartão — isso inclui ajustes de
  fatura e gastos lançados manualmente — numa única transação Prisma (exclusão
  + inserção ou nada). Compras **parceladas nunca são apagadas**; linhas
  `… - Parcela k/N` que casarem com uma parcelada existente (mesma descrição,
  mesmo total, valor igual à k-ésima) são mantidas e não reinseridas. Linhas
  negativas (pagamentos, estornos) e inválidas (data/valor malformados ou
  zero) não viram lançamento: são contadas e devolvidas no resumo. A
  classificação das descrições usa o histórico local primeiro e, para o que
  restar, uma única chamada em lote à DeepSeek (exceção documentada à §7).
  Um modo de pré-visualização (`dryRun`) devolve o plano sem escrever nada.
- **Ajuste rápido do cartão no dashboard** (história #374): bloco disponível no
  **ciclo corrente e no próximo ciclo** que mostra os cartões `active = true`
  (por nome), o **valor atual** e um campo para o **novo total**. No próximo
  ciclo o bloco exibe o aviso "Ciclo futuro: ajuste da fatura de <mês>."
  (`futureCycleAdjustmentNotice`). "Valor atual" é o total de **competência**
  já lançado na fatura do mês de fatura exibido no dashboard:
  `shiftMonthKey(mês do ciclo, cycleStartDay === 1 ? 0 : 1)` — o mesmo
  deslocamento do seletor de mês. Salvar reaproveita a rota
  `POST /api/card-invoices/set-total` e depois chama `router.refresh()`.
  **Ajuste para cima e para baixo**: alvo maior cria o `CardPurchase` de
  ajuste ("Ajuste de fatura") com a diferença; alvo **menor** cria a
  **devolução** — `CardPurchase` à vista de valor **negativo** com descrição
  `Devolução de fatura — <observação>` e categoria "Ajuste", que reduz o
  total da fatura e o consumo do ciclo. A **observação (motivo) é
  obrigatória** na devolução: sem ela a rota responde `400`, e os formulários
  (bloco do dashboard e "Definir total da fatura" em `/cartoes`) validam
  antes de enviar, com o campo sempre visível e o hint "Obrigatória quando o
  novo total for menor que o atual". Alvo igual é no-op; a devolução é
  editável/excluível como qualquer compra em `/cartoes`. Com
  `cycleStartDay = 1` e cartão com `dueDay <= closingDay`, a compra de ajuste
  do próximo ciclo aterra no mês anterior — o recálculo automático do
  snapshot (§4.6) mantém o histórico coerente.
- **Cartões fora de sincronia — próximo ciclo aberto para cartão:** a fatura
  em formação de um cartão cuja competência adianta em relação ao ciclo (ex.:
  fechamento dia 1, vencimento ≤ fechamento) compete no **ciclo seguinte**.
  Por isso o ciclo corrente e o **imediatamente seguinte** (`isNext` em
  `resolveCycleReference`) ficam "abertos para cartão": o **Ajuste rápido do
  cartão** (acima) e o **Lançamento rápido restrito a compra no cartão**
  (`QuickExpenseCard` com `cardOnly` — sem PIX/dinheiro e sem entradas,
  subtítulo "Registre uma compra no cartão…"; sem cartão ativo, estado vazio
  com link para `/cartoes`) funcionam nos dois. A mensagem "salvo em outro
  ciclo" usa a janela exibida, então uma compra lançada no próximo ciclo com
  data de hoje avisa que o consumo cai no ciclo corrente (competência pela
  data da compra). Avulsos/PIX, entradas, simulador "Posso comprar?" e
  diagnóstico do período continuam **exclusivos do ciclo corrente**; ciclos
  futuros mais distantes seguem em prévia sem lançamento.

### 3.5 Lista de compras

Itens que a família precisa comprar ou que estão acabando, mantidos em uma lista
ativa na tela `/compras` (e resumidos no dashboard, §4). Cada item é
**essencial** (consumível básico) ou **desejável**; a lista ativa ordena
essenciais primeiro e desejáveis ao final, ambos do mais antigo para o mais novo,
com desempate por nome pt-BR. Comprados saem da lista ativa, mantendo o
histórico, e **não** geram gasto automaticamente.

- **Campos** (`shopping_items`): nome (1–120), `kind` (`ESSENCIAL`/`DESEJAVEL`),
  categoria opcional, quantidade (1–999, padrão 1), preço unitário estimado em
  centavos (opcional; `0`/ausente = "sem preço"), fonte/quantidade de amostras/
  data do preço, `purchased`/`purchasedAt` e `addedOn` (`YYYY-MM-DD` no fuso da
  família, imutável após a criação).
- **API**: `GET/POST /api/shopping-items` e
  `PATCH/DELETE /api/shopping-items/[id]` (POST `201` com `Location`, PATCH
  parcial `200`, DELETE `204`, validação `400`, id inexistente `404`).
- **Preço manual (entrada de primeira classe)**: o preço pode ser informado no
  cadastro (campo opcional) ou a qualquer momento por item, pela ação
  "Informar preço"/"Editar preço", persistido em centavos pelo
  `PATCH /api/shopping-items/[id]` com `priceSource = "manual"`,
  `priceSampleCount = 0` e `priceFetchedAt = null`. Não chama o provedor
  externo e funciona mesmo sem `PRICE_SEARCH_API_KEY` (inclusive quando a
  pesquisa responde `503`). Preço vazio ou `0` significa "sem preço" e não entra
  no total.
- **Pesquisa de preço sob demanda (opcional)**: `POST /api/shopping-items/[id]/price`
  usa uma fonte externa compatível com a API do SerpAPI para Google Shopping
  (`engine=google_shopping`, `gl=br`, `hl=pt-br`), configurável por
  `PRICE_SEARCH_API_URL` (padrão `https://serpapi.com/search.json`) e
  `PRICE_SEARCH_API_KEY`. Sem a chave a rota responde `503` sem chamar o
  provedor; falha/timeout (5s) responde `502` sem alterar o item. Envia **apenas
  o nome do produto** ao provedor. O preço estimado é a **moda** das amostras
  (empate → menor; sem repetição → mediana, no par a menor das centrais) e é
  sempre **unitário**; o total do item é `unitário × quantidade`.
- **Planejamento**: `buildShoppingPlan` soma só itens com preço, separa
  essenciais/desejáveis, informa quantos estão sem preço e converte o total em
  dias da diária do ciclo (`ceil(total / diária)`), sem reservar nem alterar os
  cálculos financeiros. Desejáveis com 30 dias ou mais recebem o rótulo
  **"adiado"**. O dashboard só exibe o card com ao menos 1 item ativo, limitado
  a 8 itens (`previewShoppingItems`), com link "Ver todos" para `/compras`.

> Regra central: o mesmo gasto nunca é contado duas vezes. Gasto pago no
> cartão substitui o gasto avulso correspondente — por isso um gasto avulso
> com forma de pagamento **crédito** não conta diretamente (§3.3).

## 4. Dashboard

O dashboard exibe:

1. **% da renda mensal consumida** — número grande, é o protagonista.
2. **Dias para o fim do ciclo financeiro**, contando o dia corrente (o ciclo
   começa em `cycleStartDay`; ex.: dia 08 com o ciclo fechando no dia 15 ⇒
   "8 dias para o fim do ciclo"). A **moldura do dashboard é o ciclo**: com
   `cycleStartDay ≠ 1`, o `%`, a projeção e os valores em R$ do card usam a
   janela `[início do ciclo, próximo início)` para renda, obrigações, avulsos,
   cartão (pela **data da compra** — §3.4), série e categorias (§4.1). Com
   `cycleStartDay = 1` a janela coincide com o mês calendário. O `?mes` do
   seletor é o **mês de início do ciclo** (ex.: `2026-10` = 15/10–14/11),
   exibido pelo **mês da fatura** (início + 1 ⇒ "novembro de 2026"). O ciclo
   futuro pode ser pré-visualizado (previsão com o que já está lançado: rendas,
   contas fixas e faturas) — "O ciclo começa em N dias" e o aviso "Ciclo
   futuro". A prévia também exibe o card **"Pode gastar por dia"** com a diária
   prevista (§4.1).
3. **Feedback comparativo**: mensagem textual comparando o mês atual com os
   últimos `N` meses (padrão `N = 4`).
4. **Cor de fundo** do dashboard, interpolada do verde ao vermelho.
5. **Valores em R$ do card principal** — renda, já consumido, ainda disponível
   (ou estourado em) e projeção de fechamento — para decompor o `%` em dinheiro
   e responder "quanto ainda cabe" sem cálculo mental. Usam exatamente a mesma
   janela do `%` (§4.1). As faturas que **vencem** na janela (compras de ciclos
   anteriores) aparecem numa **linha informativa** ("Faturas a pagar no ciclo"),
   fora do consumo.

### 4.1 Fórmula do consumo

A **janela do dashboard** (com `cycleStartDay ≠ 1`) é o ciclo financeiro:
`[início do ciclo, próximo início)`; com `cycleStartDay = 1` ela coincide com
o mês calendário. Tudo que entra na conta usa essa janela:

- **entradas fixas** cuja ocorrência de `receiveDay` cai na janela (vigência
  checada no mês da ocorrência) e **entradas avulsas** pela `date`;
- **saídas fixas** cuja ocorrência de `dueDay` cai na janela (vigência no mês
  da ocorrência) — cada ocorrência pertence a exatamente um ciclo, então uma
  despesa paga antes do início da janela **não** reaparece nela;
- **compras no cartão pela data** (competência de consumo, §3.4): a parcela
  `k` entra no ciclo da data da compra + `k−1` meses. A fatura paga dentro da
  janela por compras anteriores **não** entra no consumo (vira a linha
  informativa de caixa);
- **gastos avulsos** no orçamento pela `date` — no ciclo corrente, até hoje;
  em ciclo fechado, a janela inteira.

```
consumido_ciclo = saidas_fixas_que_vencem_na_janela
              + gastos_avulsos_da_janela (não pagos no cartão)
              + compras_no_cartao_da_janela (parcela k na compra + k−1 meses)

renda_ciclo = entradas_fixas_recebidas_na_janela + entradas_avulsas_da_janela
percentual_consumido = consumido_ciclo / renda_ciclo * 100
```

O dia é limitado ao tamanho do mês (vencimento 31 em mês de 30 vence no dia
30); como a janela tem 28–31 dias, cada dia-do-mês ocorre no máximo uma vez
nela. A série diária usa a mesma janela e o eixo é o do ciclo (dia 1 =
`cycleStartDay`), de modo que `sum(série) === consumido_ciclo`.

Na **pré-visualização de ciclo futuro**, o dashboard também mostra o card
"Pode gastar por dia" com a **mesma regra/fórmula** do ciclo corrente:
`(renda − obrigações − avulsos − cartão) / dias do ciclo`, usando `asOf` no
início da janela (`reference.asOf = window.start`), de modo que todos os dias
do ciclo contam como restantes. O cartão é consumo (compras/parcelas pela
data), não obrigação. O conjunto de dados é o mesmo já carregado pela prévia —
nenhuma consulta adicional é feita; lançamento rápido e ajuste rápido do
cartão funcionam no ciclo corrente e no **próximo ciclo** (o lançamento
restrito a compra no cartão — §3.4), permanecendo fechados nos demais.

### 4.2 Regra de situação (cor)

Percentual cru não basta: gastar 80% com 2 dias para o fim do ciclo é diferente
de gastar 80% com 20 dias. Além disso, as saídas fixas já valem 100% desde o
início da janela (SPEC §5.2), então não podem inflar o ritmo: elas
são **obrigações conhecidas** e o ritmo mede o **gasto variável** (avulsos +
compras do cartão) contra o orçamento diário disponível.

```
obrigacoes       = saidas_fixas_que_vencem_na_janela
orcamento_livre  = max(renda_ciclo - obrigacoes, 0)
diaria_disponivel = orcamento_livre / dias_da_janela

gasto_diario = (gastos_avulsos_da_janela + compras_do_cartao_da_janela)
             / max(dias_decorridos_da_janela, 1)
coeficiente  = gasto_diario / diaria_disponivel
```

`dias_da_janela`/`dias_decorridos_da_janela` são os dias do ciclo (28–31) e os
dias decorridos contando hoje; com `cycleStartDay = 1`, os do mês calendário.

Quando `diaria_disponivel == 0` (obrigações ≥ renda), o coeficiente cai no
fallback `projecao_ciclo / renda_ciclo`, em que:

```
projecao_ciclo = obrigacoes + gasto_diario * dias_da_janela
```

Faixas do coeficiente → nível e intenção de cor:

| Ritmo | Nível | Cor |
| --- | --- | --- |
| `<= 0,80` | ok | verde |
| `0,81 – 1,00` | atenção | verde-limão |
| `1,01 – 1,25` | cuidado | amarelo |
| `1,26 – 1,60` | alerta | laranja |
| `> 1,60` | crítico | vermelho |

Regra adicional: se `percentual_consumido >= 100`, o nível é **crítico**
(vermelho), independentemente do coeficiente.

A cor final é interpolada continuamente (matiz de 120° → 0°) em função do
coeficiente, produzindo o degradê verde→vermelho. A implementação de referência
está em `src/lib/finance.ts`.

O nível existe para escolher a **cor**: o card principal não exibe selo textual
do nível ("Ok", "Atenção", "Crítico"…) — a situação é lida pela cor de fundo e
pelo feedback do rodapé.

**Projeção de fechamento da série diária.** A série diária (`buildDailySeries`
para o mês calendário e `buildCycleDailySeries` para o ciclo — §4.1) separa cada
dia em duas parcelas: `obligationDailyCents` (saídas fixas da janela e, no mês
calendário, parcelas de cartão de compras anteriores) e `variableDailyCents`
(avulsos e cartão pela data da compra). A projeção de fechamento trata as
obrigações como valores mensais conhecidos — somadas **uma única vez** no total
da janela, sem virar taxa diária — e extrapola **apenas o gasto variável** no
ritmo dos dias decorridos:

```
obrigacoes_total      = soma(obligationDailyCents)
variavel_decorrido    = soma(variableDailyCents[0..dias_decorridos-1])
projecao              = round(obrigacoes_total
                        + (variavel_decorrido / max(dias_decorridos, 1)) * dias_da_janela)
```

Os centavos são inteiros e o arredondamento acontece só no resultado final.
Uma fixa que vence no início da janela não infla a projeção, e fixas com
vencimento futuro (ainda não decorrido) entram integralmente em
`obrigacoes_total` — não são omitidas. A distribuição da série no eixo do
gráfico não muda: a obrigação continua no dia do vencimento; a soma inteira vale
apenas para a projeção.

Casos-limite:

- **`dias_decorridos = 0`**: não há extrapolação. `projecao = obrigacoes_total +
  variavel_total` (o variável já registrado na janela), refletindo apenas as
  entradas conhecidas.
- **Janela fechada (`dias_decorridos = dias_da_janela`)**: a projeção é
  exatamente o total de gastos da série (`obrigacoes_total + variavel_total`),
  preservando `sum(série) === consumido`.

Esse valor é o `projectedMonthEndCents` consumido pelo texto de revisão do mês
("No ritmo atual, a projeção de fechamento é R$ …"), pela IA de revisão e pelo
snapshot. A projeção do card principal (§§4.1/4.2, `FinanceStatus.projectedCents`
em `src/lib/finance.ts`) já segue a mesma separação entre obrigações e ritmo
variável.

### 4.3 Feedback comparativo

- Guarda-se, por mês, o percentual consumido (pode ser derivado das transações).
- Compara-se o mês corrente com os últimos `N` meses fechados.
- **Mês válido para comparação**: só entra na base (média, contador "últimos N
  meses" e alertas) um mês com **pelo menos 1 entrada e 1 saída** registradas.
  Meses vazios ou pela metade (só renda, ou só gasto) são ignorados.
- **Mínimo de 2 meses válidos** antes de qualquer comparação ou média
  histórica (`MIN_COMPARISON_MONTHS`). Abaixo disso não há base estatística:
  - o feedback do card é _"Ainda não há histórico suficiente."_;
  - os alertas de categoria ("acima da média dos últimos N meses") e o texto
    _"Tudo certo: nenhuma categoria ficou acima da média…"_ não aparecem;
  - a avaliação de mês fechado pela IA não envia média de meses anteriores.
- Mensagens possíveis (com base suficiente):
  - _"Estão melhores que os últimos N meses."_
  - _"Estão melhores que X dos últimos N meses."_
  - _"Estão piores que os últimos N meses."_
- Critério padrão de "melhor": percentual do mês corrente menor que o dos
  meses comparados. A fase de implementação pode refinar com projeção do mês
  (percentual projetado até o fim do mês).

### 4.4 Ampliação do dashboard (história #224)

Esta seção **supersede** restrições anteriores desta SPEC onde houver conflito.

- Valores monetários passam a ser exibidos em **R$ (`pt-BR`)**, além do
  percentual (supera o "sem valores monetários" do §7).
- Gráficos em **SVG/CSS puro** (`role="img"` + `aria-label`), sem biblioteca de
  charts:
  - **"Para onde vai a renda"**: barra empilhada + lista com o destino da renda
    do mês (contas fixas, fatura do cartão, gastos avulsos e a sobra); a
    orientação sobre estouro do ciclo fica no bloco único do §4.7.
  - **"Consumo por dia"**: barras do consumo **variável** do dia (avulsos no
    orçamento pela `date` + parcelas de cartão de compras do próprio mês pela
    data da compra) + marcadores de vencimento (fixas/fatura) no rodapé, fora
    da escala; dia de hoje destacado e dias futuros atenuados
    (`buildConsumptionChartView`, `src/lib/dashboard-charts.ts`). Abaixo do
    plot, **eixo de dias**: uma célula por dia (mesma largura do slot da barra)
    com o número do dia — hoje em destaque (negrito/verde), vencimento em
    âmbar, futuro atenuado. O card é `@container`: com **container < 512px**
    (`@lg`) só os marcos de `narrowDayLabels` aparecem (1, hoje, último e
    múltiplos de 5; nunca dois consecutivos de dois dígitos, senão "30 31" fica
    colado como "3031"), e com card largo vêm **todos os dias**. O **dia
    típico** (moda; mediana como
    fallback, `typicalDailySpend`) aparece **só no resumo** ("Dia típico (Moda):
    R$ X · N dias acima") — sem linha no plot, pois a linha de referência
    cruzava o gráfico no meio e confundia a leitura.
- **Séries diárias** (`src/lib/dashboard-series.ts`, funções puras): eixo da
  **janela do dashboard**. Avulsos no orçamento na `date`; fixas na ocorrência
  do `dueDay` dentro da janela (limitado ao tamanho do mês); compras do cartão
  pela **data** (parcela `k` no ciclo da compra + `k−1` meses — §3.4), como
  consumo. Avulsos `CREDIT` não entram (evita dupla contagem, §3.3). A soma da
  série coincide com `consumedCents` (mesma janela, §4.1). Ciclo corrente
  acumula até hoje; ciclo fechado cobre a janela toda; com `cycleStartDay = 1`
  a janela é o mês calendário.
  A mesma série expõe `variableDailyCents` (barras do "Consumo por dia") e
  `obligationDailyCents` (marcadores de vencimento das fixas).
- **Avaliação de ciclo fechado por IA** (DeepSeek, opcional via
  `DEEPSEEK_API_KEY`): supervisor `src/lib/ai/deepseek.ts`. Somente agregados
  **numéricos** são enviados; o veredito e o fallback são locais. Cache em
  `MonthlyReview` (PostgreSQL) pelo mês de início do ciclo. Sem chave →
  `503 { "error": "ai_unavailable" }` + fallback local.
- **Ajuste rápido do cartão** (história #374): **botão na zona Ações** que abre
  um **modal** com o formulário de ajuste — o usuário escolhe um cartão ativo,
  vê o valor atual da fatura do **mês de fatura exibido** e informa o novo
  total, lançado pela mesma semântica de `/cartoes` — aumento ou **devolução
  com observação obrigatória** (§3.4). O botão aparece no ciclo corrente e no
  **próximo ciclo** (com o aviso "Ciclo futuro…" no modal, §3.4); a #374 é
  preservada e o ajuste rápido continua na zona **"Ações"**. Salvar fecha o
  modal (`onSaved`) e o dashboard se atualiza por trás.
- **Lançamento rápido como botão + modal** (história #226, uso com dedos): o
  card de lançamento vira um **botão "＋ Lançar"** na zona Ações que abre o
  mesmo formulário em modal (avulsos/PIX + entradas + compra no cartão no
  ciclo corrente; modo `cardOnly` no próximo ciclo). Salvar fecha o modal e
  atualiza o dashboard; falhas de rede/validação continuam dentro do modal.
  Os dois botões ficam em grade de duas colunas (`sm:grid-cols-2`) na zona
  **"Ações"**; o formulário é o mesmo componente testado
  (`QuickExpenseCard`/`QuickCardAdjustmentCard`).
- **Simulador "Posso comprar?"** (história #367, zona **"Compromissos"**, abaixo
  de "Parcelas futuras"): renderizado na seção de compromissos do dashboard
  **apenas no ciclo corrente** e quando a diária existe. O usuário informa o
  valor da compra e **em quantas parcelas** vai pagá-la, e vê o veredito local
  (`PurchaseSimulator`, lib e rota de IA). O impacto orçamentário usa **somente
  a 1ª parcela**; as demais formam um **compromisso futuro apenas informativo**,
  sem veredito para ciclos futuros. O rateio é o mesmo de
  `allocateInstallments` (§3.4): `base = floor(valor/N)` e o resto vai na **1ª
  parcela** (ex.: `R$ 1.000,00` em `3×` → `333,34 / 333,33 / 333,33`, com
  `R$ 666,66` de compromisso futuro). A **meta de economia** do ciclo
  (`savingsGoalCents`, #366) **só pode piorar** o veredito, nunca melhorar: com
  restante > 0, se a 1ª parcela ≥ restante o veredito é `nao`; se a 1ª parcela ×
  2 ≥ restante, no mínimo `cuidado`; sem meta (`null`/`0`) ou com meta atingida
  (restante `0`) o veredito é idêntico ao cenário sem meta. A IA (opcional)
  recebe apenas agregados **numéricos** da simulação (incluindo parcelas e
  meta); sem chave ou em falha, o resultado local é exibido.
- **Meta de economia acionável** (história #378): o card de progresso usa o
  **guardado realizado até hoje** (não o orçamento variável inteiro), a diária
  compara "com meta × sem meta" e o card exibe quantos dos últimos 12 meses
  fechados bateram a meta — fórmulas, convenção de dias e textos exatos no §4.8.
- O seletor de mês do dashboard navega para `/?mes=YYYY-MM` (prop `basePath`),
  onde `YYYY-MM` é o **mês de início do ciclo** — exibido, no dashboard, pelo
  **mês da fatura** (`início + 1`: `?mes=2026-10` aparece como "novembro de
  2026"; `cycleStartDay = 1` mantém o rótulo do próprio mês). O intervalo da
  janela ("15/10 a 14/11") fica abaixo do rótulo.
- **Troca de mês sem "Carregando…" eterno**: ao navegar, o conteúdo do ciclo
  anterior **permanece na tela** (não é substituído pelo skeleton) e aparece o
  status acessível "Atualizando o mês…" (`role="status"`, `aria-live="polite"`);
  os controles ficam desabilitados só durante a troca. Clique repetido no mesmo
  mês é ignorado (um único `router.push`). Se o mês confirmado não chegar em
  10 s, surge "A atualização do mês está demorando." com o botão "Tentar
  novamente" (`role="alert"`) e os controles **voltam a responder**; ao
  confirmar, o status desaparece. O skeleton fica reservado à primeira carga da
  rota (`loading.tsx`). O `/historico` usa a mesma lógica.
- **Resolução do `?mes`** (`resolveCycleReference`): ausente/inválido → ciclo
  **corrente** (dados acumulados até agora); ciclo **fechado** → janela inteira
  (cálculo ao vivo); ciclo **futuro** → **pré-visualização**: o dashboard
  mostra a previsão com o que já está lançado (rendas, contas fixas e faturas),
  com o aviso "Ciclo futuro" e o contador "O ciclo começa em N dias"; o
  seletor avança um ciclo por vez. Com `cycleStartDay = 1`, tudo isso coincide
  com o mês calendário. `resolveReferenceDate`/mês calendário continuam valendo
  para o `/historico` e para os snapshots (§4.6).

### 4.5 Consumo disponível e média diária

Métrica **informativa** (mantida no histórico/snapshots, não mais exibida como
subtítulo do card principal — a orientação do ciclo é o bloco único do §4.7):

```
consumo_disponivel = max(entradas_do_mes − gastos_fixos_ativos, 0)
media_diaria       = consumo_disponivel / dias_da_janela   (Math.round)
```

- `entradas_do_mes` = entradas fixas cuja ocorrência de `receiveDay` cai na
  janela + entradas avulsas da janela (com `cycleStartDay = 1`, o mês
  calendário).
- `gastos_fixos_ativos` = saídas fixas cuja ocorrência de `dueDay` cai na
  janela (`isActiveInMonth` no mês da ocorrência).
- **Faturas de cartão e gastos avulsos não entram na subtração** — são
  **consumo variável**, não obrigações fixas (§3.2/§3.4).
- Janelas: **ciclo** (dias da janela), **mês** (dias do mês calendário) e
  **dias decorridos**. `dias <= 0` ⇒ média `R$ 0,00`, sem divisão por zero nem
  `NaN`.
- UI: no **ciclo corrente**, o bloco único de recomendação (§4.7) é a fonte da
  orientação; o `MonthSpendCard` não exibe mais subtítulo de consumo/disponível
  e o `IncomeAllocationCard` não repete "Consumo disponível", "Saldo do mês" nem
  "No vermelho". A métrica continua disponível como leitura informativa no
  histórico/snapshots (§4.6).
- Quando `gastos_fixos_ativos >= entradas`, o consumo disponível é `0` e o card
  exibe apenas a mensagem de indisponibilidade, sem valores em R$.
- Implementação: `consumptionAvailableCents`/`consumptionDailyAverageCents`
  (`src/lib/finance.ts`), `buildConsumptionSummary`/`consumptionAverageLabel`
  (`src/lib/dashboard-series.ts`) e `loadDashboardData` (`src/lib/dashboard.ts`).
- Distinção: o `%` (`consumedCents`, §4.1) inclui fixas, avulsos e compras do
  cartão; o orçamento livre do ciclo (`dailyAllowanceCents`) subtrai as fixas e
  divide pelos dias **restantes** (avulsos e cartão consomem esse orçamento ao
  longo do ciclo); esta métrica separa o **consumo variável** das obrigações
  fixas, sem alterar nenhum desses cálculos.

### 4.6 Mês fechado é um snapshot recalculável

Um mês estritamente anterior ao corrente é **fechado**: seus números viram um
snapshot (`monthly_snapshots`), fonte do `/historico` e das comparações.

- **Captura sem cron:** a primeira escrita (gancho no client Prisma) ou a
  primeira leitura de `/` ou `/historico` no mês seguinte captura os meses
  fechados ausentes (janela automática de 12 meses). Meses sem movimentação não
  geram snapshot; se receberem um lançamento retroativo, a captura seguinte os
  cria.
- **Recálculo automático:** qualquer lançamento criado, editado ou excluído
  (incluindo ajustes de fatura e a importação de CSV) recalcula a janela
  automática de 12 meses **depois** da mutação — o snapshot espelha o dado
  real, não o estado da primeira captura. Mês fechado que fica **sem
  movimentação** tem o snapshot removido (simetria com a regra de criação). O
  gancho pós-mutação não memoiza: cada lançamento pode alterar um mês fechado.
- **Correção profunda:** fora da janela automática, a correção é explícita via
  `npm run db:snapshots -- --force [--month AAAA-MM]` (§README), que recalcula
  (e remove, se o mês ficou vazio) os meses pedidos.
- **Leitura:** o `/historico` e as comparações do dashboard leem o snapshot
  (agregados, série diária, consumo disponível e categorias) — `elapsedDay` é o
  mês inteiro. O **dashboard** em si é sempre recalculado ao vivo na janela do
  ciclo (§4.1), incluindo ciclos fechados. Os snapshots continuam por **mês
  calendário**.
- **Legado:** capturas anteriores à série diária (sem
  `variableDailyCents`/`obligationDailyCents`/split de renda) caem no cálculo ao
  vivo até um `--force`. Snapshots são retidos por tempo indeterminado
  (alvo ≥ 5 anos), sem expurgo automático.

### 4.7 Alerta único de ritmo do ciclo

No **ciclo corrente com dados** o dashboard mostra **um único bloco de
recomendação** (`buildSpendAdvice`/`SpendAdviceCard`), comparando o **consumo
variável** do ciclo (avulsos + compras do cartão pela data) com o **orçamento
variável** `max(renda_ciclo − saídas_fixas − meta_economia, 0)`, onde a meta de
economia é opcional (`savingsGoalCents`; `null`/`0` = sem meta):

```
diaria_variavel   = round(orcamento_variavel / dias_da_janela)
esperado_ate_hoje = diaria_variavel × dias_decorridos
delta             = consumido_variavel − esperado_ate_hoje
```

- **Estouro** (`consumido_variavel > orcamento_variavel`) tem precedência sobre
  os demais estados e substitui o bloco de ritmo: _"Orçamento variável do ciclo
  estourado em R$ X. Reduza o consumo pelos N dias restantes."_ (vermelho,
  `role="alert"`/`aria-live="assertive"`).
- **Adiantado** (`delta > 0`): `dias_adiantado = ceil(delta / diaria_variavel)`;
  _"Segure o consumo por N dias para se manter dentro do necessário."_ (âmbar).
- **Atrasado** (`delta < 0`): `dias_atrasado = floor(|delta| / diaria_variavel)`;
  economia projetada =
  `max(orcamento_variavel − round(consumido_variavel / dias_decorridos × dias_da_janela), 0)`;
  _"Você está N dias atrás do consumo esperado. Continue assim para economizar
  R$ X até o fim do ciclo."_ (âmbar).
- **No ritmo** (`delta = 0`): _"No ritmo esperado: continue assim para fechar o
  ciclo dentro do orçamento."_ (verde).

Adiantado/atrasado/no ritmo usam `role="status"`/`aria-live="polite"`.
**Limites:** o bloco só existe com `isCurrentCycle === true`,
`diaria_variavel > 0` e `hasMovements === true` (mesma base do estado `ok`);
em ciclo fechado/futuro, sem renda, sem orçamento variável ou sem movimentação
nada é renderizado (sem espaço vazio). O card principal segue como única
fonte de "por dia" (tile `Por dia`, com a regra planejada × efetiva da §4.8) e
da orientação do ciclo; `IncomeAllocationCard` não repete esses números nem a
orientação. Com meta configurada, o card mostra também o tile `Meta/Atual`
(meta do ciclo / guardado realizado, §4.8).

### 4.8 Meta de economia acionável (história #378)

A meta de economia (`AppSettings.savingsGoalCents`) é um valor **único atual**,
aplicado **retroativamente** aos meses fechados — não há histórico versionado de
meta por mês/ciclo no banco. `null`/`0` = sem meta: o card de meta/histórico não
é renderizado, o comparativo não aparece e o dashboard mantém o comportamento
anterior.

**Guardado realizado até hoje** (`savingsGoalSavedCents`) — substitui a leitura
antiga que usava o orçamento variável inteiro (`renda − fixas − gasto`) como
"guardado estimado", que inflava o valor no início do ciclo:

```
B = max(renda_ciclo − saídas_fixas, 0)
G = max(0, round(B × dias_decorridos / dias_da_janela) − consumo_variável)
```

- `dias_decorridos = elapsedCycleDays` e `dias_da_janela = cycleLengthDays`
  seguem a convenção **inclusiva** existente: o dia de hoje conta como decorrido
  e `remainingDays` também conta hoje, portanto
  `dias_decorridos + remainingDays = dias_da_janela + 1`.
- `consumo_variável` = avulsos + compras do cartão pela data (§4.1).
- `windowDays <= 0` ⇒ tratado como `1` (nunca há divisão por zero).
- No fechamento do ciclo o critério é o mesmo do histórico: `G = renda −
  consumo_total` (guardado do mês = `max(0, incomeCents − consumedCents)`).
- Card "Meta de economia" (`savingsGoalProgress`): `percent =
  min(100, round(G / meta × 100))`, `restante = max(meta − G, 0)`,
  `por dia restante = ceil(restante / remainingDays)`; com `remainingDays = 0`
  exibe o restante integral (finito, sem `Infinity`/`NaN`). O card mostra
  "Guardado estimado", "Restante" e "Por dia restante".

**Diária planejada × efetiva nos tiles do card principal**
(`dailyAllowanceCents` / `dailyAllowanceScenarios` / `buildDailyAllowanceStats`):
"com meta" reserva a meta antes de calcular a diária
(`obrigações = fixas + meta`); "sem meta" considera somente as fixas. A diária
com meta é sempre **menor ou igual** à sem meta. `hasData` dos dois cenários é
derivado dos dados-base (renda/fixas, sem somar a meta), então configurar a meta
**não** inventa dados do ciclo.

```
B         = max(renda_ciclo − saídas_fixas [− meta], 0)
N         = cycleLengthDays(janela)
R         = remainingDays (conta hoje)
S         = consumo_variável do ciclo (avulsos + compras do cartão pela data)
planejada = round(B / N)                        // constante no ciclo
dinamica  = round((renda − obrigações − S) / R)
E         = elapsedDays (conta hoje)
efetiva   = planejada, se S <= planejada × E    // dentro do ritmo, inclui hoje
            min(planejada, dinamica), caso contrário
```

- O tile `Por dia` mostra `efetiva`: fica **parado** enquanto o gasto variável
  está dentro do ritmo **incluindo o dia de hoje** (`S <= planejada ×
  elapsedDays`, a mesma referência de `buildSpendAdvice`/`cyclePaceStatus`),
  **cai** quando o gasto acumulado passa desse limite e **nunca sobe** acima da
  planejada. Ciclo estourado mantém a diária negativa.
- Só no **ciclo corrente** o tile `Por dia` acrescenta, em letra menor, o valor
  de **hoje** entre parênteses (`(Hoje: R$ X,XX)`), calculado pela diária
  **dinâmica** (`todaySpendableCents`) — é o valor que atualiza e pode ficar
  maior que a planejada quando a família economiza. Na prévia de ciclo futuro
  não há parênteses.
- Quando há meta (`savingsGoalCents > 0`), aparece o tile `Meta/Atual` com
  `savingsGoalCents` / `savingsGoalSavedCents` (meta do ciclo / guardado
  realizado até agora), ex.: `R$ 1.000,00 / R$ 300,00`. Não é uma diária: é o
  progresso acumulado da meta. Sem meta há um único tile `Por dia`; em ciclo
  fechado (sem diária calculada) nenhum tile aparece.

**Layout**: no ciclo corrente e na prévia de ciclo futuro, a **lista de
compras fica ao lado do card principal** em grade **70/30**
(`md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]`), na zona Resumo — quando há
itens ativos. Nas **Ações**
ficam dois **botões** (grade `sm:grid-cols-2`) que abrem os **modais** do
lançamento rápido e do ajuste rápido do cartão. Em ciclo fechado, o card
principal ocupa a largura inteira sozinho.

**Histórico dos últimos 12 meses** (`loadSavingsGoalHistory` +
`savingsGoalHistory`): usa os snapshots mensais **calendário** (§4.6), no máximo
os **12 meses fechados anteriores**, **excluindo o mês/ciclo corrente**. Só
entra no **denominador** o mês com movimentação (`incomeCents > 0` ou
`consumedCents > 0`); meses sem snapshot/dados ficam fora, sem virar "meta não
atingida". Um mês bateu a meta ⇔ `max(0, incomeCents − consumedCents) >= meta`.
Texto exato com dados: `Meta atingida em {metCount} de {evaluatedCount} meses
fechados nos últimos 12 meses.`; sem meses com dados: `Ainda não há meses
fechados suficientes para o histórico.`

- Com `cycleStartDay ≠ 1` o histórico continua por **mês calendário** (limitação
  conhecida); não é alinhado à janela do ciclo financeiro.
- A meta não altera as fórmulas de projeção de fechamento nem do simulador
  "Posso comprar?" (§4.4) além de reutilizar o novo guardado realizado.

### 4.9 Modo de consumo do ciclo (história #380)

A escolha entre medir o consumo pela **renda** (`INCOME`, default) ou pelo
**orçamento variável** (`VARIABLE_BUDGET`) é um valor único persistido em
`AppSettings.consumptionMode`. Recarregar a Home mantém a escolha. O seletor
`ConsumptionModeToggle` ("Renda do ciclo" / "Orçamento variável") envia
`{ cycleStartDay, consumptionMode }` para `PUT /api/settings`.

- O modo alternativo vale para o **ciclo corrente** e a **prévia de ciclo
  futuro**. Em **ciclo fechado** o card continua no modo renda (comparação
  histórica), mesmo que a configuração esteja em `VARIABLE_BUDGET`.
- `INCOME` preserva exatamente o comportamento anterior: título "Renda do ciclo
  consumida", `% = consumo_total / renda`, `aria-valuetext` = "X% da renda
  consumida".

No modo `VARIABLE_BUDGET` a **meta de economia não é subtraída**:

```
gastos_fixos       = saídas fixas que vencem na janela do ciclo
consumo_variável   = gastos avulsos da janela + compras do cartão pela data
orcamento_variável = max(renda_ciclo − gastos_fixos, 0)
percentual         = round(consumo_variável / orcamento_variável × 100)   # 0 se orçamento = 0
excesso            = max(consumo_variável − orcamento_variável, 0)
pausa_por_dia      = ceil(excesso / max(dias_restantes, 1))
diária_disponível  = floor(max(orcamento_variável − consumo_variável, 0) / max(dias_restantes, 1))
```

`dias_restantes` é o `remainingDays` da diária (contando hoje). A barra fica
limitada a `0..100`.

**Textos do card** no modo variável:

- título "Orçamento variável consumido";
- estatísticas, nesta ordem: "Orçamento variável" (o orçamento), "Consumo
  variável" (o consumo variável), "Ainda disponível" ou "Estourado em"
  (`|orçamento − consumo|`) e "Projeção até o fim do ciclo";
- a **projeção permanece na base renda** (mesmo valor/rótulo da coluna do `%`),
  não muda de base nem é ocultada;
- dentro do orçamento: "Dentro do orçamento variável, ainda dá para gastar
  R$ X por dia nos Y dias restantes." (singular: "no dia restante.");
- estourado: "Estourado em R$ E. Pausa por dia R$ P por Y dias restantes."
  (singular: "pelo dia restante.");
- `aria-valuetext` = "X% do orçamento variável consumido".

**Orçamento variável zero** (renda ≤ gastos fixos): `% = 0` (sem `NaN`/
`Infinity`), barra vazia (`aria-valuenow="0"`) e, em `role="status"`, "Sem
orçamento variável: os gastos fixos consomem toda a renda do ciclo.". Havendo
consumo variável > 0, o card mantém "Consumo variável", "Estourado em" e a
pausa por dia, deixando claro que o `0%` é ausência de denominador, não de
gasto.

**Nível/cor** no modo variável usa o percentual do orçamento: `percent >= 100`
⇒ `red`; as demais faixas seguem `classifyLevel` sobre `ratio = percent/100`.
Com orçamento `0`: `red` se consumo variável > 0 e `green` se consumo = 0
(razão de cor `2` ou `0`).

**Fora do escopo do modo:** snapshots/histórico, comparação "melhores/piores que
os últimos meses", projeção de fechamento, simulador "Posso comprar?", meta de
economia e o bloco `SpendAdviceCard` continuam no modelo por renda. No modo
variável, a linha de feedback do card principal mostra o texto do modo em vez da
comparação histórica.

### 4.10 Reserva de emergência

O app mede **fluxo** (renda − consumo), não saldo bancário. Para responder "você
tem esse dinheiro guardado?", a família confirma um saldo por mês em
`ReserveSnapshot` (`monthKey` único, `amountCents`, `note` opcional). O saldo
confirmado é a **fonte de verdade**; a sobra estimada serve para reconciliação.
`amountCents: 0` é válido e significa "confirmei que não tenho reserva".

- **Confirmação:** formulário no card "Diagnóstico do período" envia
  `POST /api/reserve`; falha de leitura/gravação não derruba o dashboard.
- **Alvo:** `meses_alvo` (default 6) × média das contas fixas dos meses fechados.
- **Cobertura:** `saldo_confirmado / média_das_contas_fixas` (meses).
- **Gap:** `max(alvo − saldo_confirmado, 0)`.
- **Meses para o alvo:** `ceil(gap / sobra_mediana_mensal)` quando a sobra
  mediana é positiva; sem sobra, fica indefinido (`null`).
- **Reconciliação:** entre dois snapshots, `sobra_estimada = Σ sobra dos meses`
  e `não_apareceu = sobra_estimada − (saldo_atual − saldo_anterior)`. Valor
  positivo vira o aviso "R$ X da sobra estimada não apareceram na reserva".
- **Metas por objetivo** (`FinancialGoal`/`GoalAllocation`) ainda não estão no
  schema; o diagnóstico reserva o campo para a próxima fase.

O diagnóstico de período usa esses números no card e no fact sheet da IA
(§7); nomes de contas, metas e estabelecimentos não são enviados.

### 4.11 Ritmo do ciclo (% consumido × ciclo decorrido), no card principal

O card principal (§4.2/§4.9) também carrega o **ritmo do ciclo** — a comparação
maçã com maçã entre o **mesmo % consumido** que ele exibe (ciente do modo:
renda do ciclo ou orçamento variável, §4.9) e o **ciclo decorrido**. Sem card
próprio: o veredito e o marcador entram no card principal.

- **Ciclo decorrido** = dia do ciclo ÷ dias do ciclo, contando hoje (dia 18 de
  um ciclo de 30 = 60%) — desenhado como **marcador na barra de progresso do
  card** (a "linha do ritmo"), à esquerda do preenchimento quando o consumo
  está acima do ritmo.
- **Veredito** logo abaixo da barra, em **branco** (contraste sobre o fundo
  colorido do card): percentual ≤ decorrido →
  _"Dentro do ritmo do ciclo."_; percentual > decorrido →
  _"Acima do ritmo do ciclo."_. Empate é dentro. `role="status"` +
  `aria-live="polite"`; o marcador do ciclo decorrido na barra também é
  branco.
- **Diferença em R$** entre o preenchimento e o marcador, como chip ao lado do
  veredito (dentro do **mesmo** `role="status"`, sem novo live region):
  `round(base × (percent − elapsedPercent) / 100)`, na **mesma base
  mode-aware** do `%` (renda do ciclo ou orçamento variável). Acima do ritmo
  (positivo) → _"R$ X acima do ritmo até hoje"_, em **vermelho**
  (`status-danger`); abaixo (negativo) → _"R$ X abaixo do ritmo até hoje"_, no
  tom **neutro/branco** do card. Sem base válida (orçamento variável zero) ou
  com diferença zero não há chip — o veredito já cobre o caso. Usa os
  percentuais exibidos, então o valor casa com o vão desenhado na barra.
- **Derivação sem consulta**: o percentual e os dias vêm dos dados já
  carregados (`consumptionView.percent`/`view.percent` e a série do ciclo
  `elapsedDay`/`daysInMonth`) — nenhuma consulta adicional.
- **Visibilidade**: apenas no ciclo corrente (`isCurrentCycle`); em ciclos
  fechado/futuro a barra não tem marcador nem veredito nem diferença (a
  comparação de ritmo é um instrumento do "agora"). No modo
  `VARIABLE_BUDGET` com orçamento zero, o percentual do card é `0` (§4.9) e o
  critério é o mesmo.

### 4.12 Risco por cartão (próximo fechamento no ciclo exibido)

Cada cartão de crédito tem o **próprio ciclo** — vai de um fechamento ao
próximo (a compra no dia do fechamento ainda entra no ciclo que fecha naquele
dia, §3.4). O dashboard mostra o **risco do cartão**: o **próximo fechamento**
do cartão — o primeiro **estritamente depois de hoje** — como marcador na
barra do card principal, **no ciclo financeiro cuja janela contém esse
fechamento** e **na cor do cartão**.

- **Atribuição**: o fechamento de **hoje** já "passou" para efeito de risco
  (o ciclo dele se encerrou), então o cartão que fecha hoje aponta para o
  fechamento do mês seguinte — e aparece no **ciclo futuro**, não no
  corrente. Ex.: hoje 03/12, ciclo corrente 15/11–15/12: cartão que fecha
  dia 3 ⇒ próximo fechamento 03/01 ⇒ só na prévia do ciclo futuro; cartão
  que fecha dia 5 ⇒ 05/12 ⇒ no ciclo corrente.
- **Posição**: `round((fechamento − início da janela) ÷ dias da janela ×
  100)` — o mesmo eixo do `%` e do marcador de ritmo (§4.11); fechamento no
  primeiro dia da janela fica em 0% (inclusivo).
- **Marcador na barra do card principal**: um por cartão **ativo** cujo
  próximo fechamento cai na janela exibida, **na cor do cartão** (com
  contorno branco para contrastar com o fundo). O **hover** do marcador
  mostra o **nome do cartão**; o hover do marcador do ritmo (§4.11) mostra
  _"Posição no ciclo atual."_. Os marcadores são `aria-hidden` — o texto
  acessível fica nos chips.
- **Chip por cartão**, logo abaixo da barra, com **fundo na cor do cartão** e
  texto na cor de maior contraste: _"<Cartão> · fatura fecha dia <dd/mm> ·
  hoje / amanhã / em N dias_".
- **Cor**: campo do cartão (§3.4), escolhido na paleta fixa de 8 cores em
  `/cartoes`; sem cor cadastrada (ou cor inválida), a cor é **derivada do
  nome** por hash determinístico sobre a mesma paleta.
- **Visibilidade**: no ciclo corrente e na **prévia de ciclo futuro** (§4.4) —
  cada cartão aparece exatamente no ciclo em que sua fatura fecha; em ciclo
  **fechado** não há fechamento futuro na janela e os marcadores não são
  exibidos. Falha na leitura dos cartões não derruba o dashboard — a barra
  segue sem os marcadores.
- **Escopo v1**: o risco é a **posição do próximo fechamento** (quando o
  ciclo do cartão fecha e quantos dias faltam). Não depende do limite;
  % do limite consumido pode ser acrescentado depois.

### 4.13 Composição atual do dashboard (revisão de produto)

Esta seção **supersede** menções anteriores desta SPEC onde houver conflito.
A Home exibe **três zonas** de decisão, nesta ordem:

1. **Resumo do ciclo**: card principal (%, valores em R$, ritmo do ciclo,
   riscos por cartão (§4.12), tiles da diária), lista de compras (quando há
   itens ativos, em grade 70/30 ao lado do card) e o alerta único de ritmo
   (§4.7).
2. **Ações**: lançamento rápido e ajuste rápido do cartão (botões + modais,
   §4.4/§3.4).
3. **Compromissos**: destino da renda, consumo por dia, gastos por categoria
   e meta de economia.

**Saíram da Home** (reduzir a extensão da página e o número de decisões
competindo pela atenção; componentes, libs, testes e rotas continuam no
código para reuso futuro):

- "Compromissos futuros" (`FutureCommitmentsCard`);
- "Posso comprar?" (`PurchaseSimulator`, §4.4);
- "A pagar" (`OpenExpensesCard`);
- a zona **"Explorar"** inteira: diagnóstico do período
  (`PeriodDiagnosisCard`) e revisão do mês por IA (`MonthReviewPanel`, §4.4).

O seletor de mês, a prévia de ciclo futuro e todos os demais comportamentos
descritos nas seções anteriores seguem valendo.

### 4.14 Privacidade dos valores em R$ (discrição)

O dashboard é a tela inicial e pode ser aberto em dispositivos compartilhados.
Para discrição, **ao abrir a Home todo valor em R$ aparece oculto** como
`R$ ****` desde o primeiro paint. Um **botão de olho** discreto alinhado à
direita, acima do seletor de mês, revela os valores; com eles à mostra, o mesmo
botão os oculta novamente.

- Ficam ocultos **todos** os valores monetários da Home, em todos os cards:
  card principal (renda, consumido, disponível/estourado, projeção, tiles da
  diária, fatura do ciclo, feedback e delta do ritmo), destino da renda, gastos
  por categoria, meta de economia, lista de compras, consumo por dia (resumo
  textual) e alerta de ritmo.
- **Percentuais, barras de progresso, gráfico (formas), ciclo financeiro,
  contador de dias e intervalo do ciclo continuam visíveis** nos dois estados.
- O estado **não é persistido**: recarregar/abrir a Home de novo volta a
  ocultar. A visibilidade escolhida sobrevive à troca de ciclo (`?mes=...`)
  dentro da mesma visita.
- Apenas a **Home** aplica a máscara; as demais telas e modais continuam
  exibindo os valores como antes.

## 5. Regras de negócio relevantes

No **dashboard** (com `cycleStartDay ≠ 1`), "mês" significa a **janela do
ciclo** (§4.1); fora dele (CRUDs, `/historico`, snapshots) a referência segue
o mês calendário. Com `cycleStartDay = 1` as duas coisas coincidem.

1. **Renda do período** = entradas fixas recebidas na janela (ocorrência de
   `receiveDay`) + entradas avulsas pela `date`.
2. **Saídas fixas** contam 100% na janela em que **vencem** (ocorrência de
   `dueDay`), pagas ou não — cada ocorrência pertence a um único ciclo, então
   uma conta já paga antes da janela não reaparece nela.
3. **Gasto avulso** pago em dinheiro/débito/pix conta na data (dentro da
   janela).
4. **Gasto no cartão** conta pela fatura do mês de vencimento (§3.4) na tela
   de cartões; **no dashboard**, pela **data da compra** (parcela `k` no ciclo
   da compra + `k−1` meses), com as faturas pagas na janela aparecendo só como
   linha informativa.
5. **Compra parcelada**: valor total dividido pelo número de parcelas; cada
   parcela em sua fatura. No rateio, `base = floor(valor/N)` e o resto vai na
   **1ª parcela**. No simulador "Posso comprar?" (§4.4), apenas a **1ª parcela**
   pesa no orçamento do ciclo; as demais são **compromisso futuro informativo**
   (sem veredito para ciclos futuros). Parcelas ausentes/inválidas normalizam
   para `1` no núcleo; a rota de IA rejeita com `400` parcelas ≤ 0, não inteiras
   ou enviadas como texto. A meta de economia do ciclo **só pode piorar** o
   veredito, nunca melhorá-lo.
6. Se `renda_mensal == 0`, o percentual é indefinido: exibir estado neutro e
   orientar o cadastro de entradas.
7. Não contam para o orçamento: transferências internas, receitas avulsas
   (podem ser adicionadas depois).
8. **Consumo disponível** = `max(entradas_do_mes − gastos_fixos_ativos, 0)`,
   nunca negativo. Faturas e avulsos são consumo variável e **não** entram.
   Métrica informativa, distinta do `%` e do orçamento livre do ciclo (§4.5).

## 6. Telas (MVP)

| Rota | Descrição |
| --- | --- |
| `/login` | Login da família. |
| `/` | Dashboard (pode ser o dashboard ou redirect para `/login`). |
| `/entradas` | CRUD de entradas fixas. |
| `/saidas` | CRUD de saídas fixas. |
| `/gastos` | Lançamento e listagem de gastos avulsos. |
| `/cartoes` | Cartões e compras/faturas. |
| `/compras` | Lista de compras (essenciais/desejáveis), pesquisa de preço e planejamento do gasto. |
| `/historico` | Histórico mensal e comparações. |
| `/configuracoes` | Configurações do app e bloco "Baixar meus dados". |
| `/ajuda` | Manual de uso com prints de cada tela e glossário dos conceitos. |
| `/offline` | Fallback do PWA quando não há conexão (rota pública). |

O MVP desta fase entrega o **dashboard** funcional com dados; as telas de CRUD
são entregas seguintes.

### 6.1 Baixar meus dados (exportação e backup)

Em `/configuracoes`, o bloco **"Baixar meus dados"** permite à família baixar
uma cópia completa dos dados: o botão principal **"Baixar tudo (JSON)"** e a
lista **"CSV por tabela"** com um link para cada uma das 11 tabelas do domínio
(`incomes`, `variable_incomes`, `fixed_expenses`, `credit_cards`,
`variable_expenses`, `card_purchases`, `monthly_snapshots`,
`monthly_category_snapshots`, `app_settings`, `monthly_reviews`,
`shopping_items`), rotuladas em pt-BR a partir de `EXPORT_TABLES` (a lista de
compras aparece como **"Lista de compras"**).

Contrato de `GET /api/export` (autenticado; sem sessão responde 401):

- **JSON completo** (`/api/export` ou `?formato=json`): corpo
  `{ versao: 1, geradoEm, fuso, tabelas: { <tabela>: [...] } }` com as 11
  chaves; valores monetários em centavos inteiros; data de negócio `date`/
  `purchaseDate` como `YYYY-MM-DD` no fuso da família; `createdAt`/`updatedAt`
  em ISO 8601 UTC. Arquivo `finfam-dados-YYYY-MM-DD.json`.
- **CSV por tabela** (`?formato=csv&tabela=<nome>`): cabeçalho exatamente na
  ordem de colunas de `EXPORT_TABLES`, valores monetários via `formatCents`
  (`R$ 1.234,56`), vírgula como separador, aspas RFC 4180, BOM UTF-8 e
  neutralização de fórmula. Arquivo `finfam-<tabela>-YYYY-MM-DD.csv`.
- Parâmetros inválidos retornam 400; falha ao consultar os dados retorna 500
  com mensagem de erro, sem corpo parcial.

Estados visuais do bloco: **inicial** (links habilitados), **carregando**
(link acionado desabilitado exibindo "Preparando…"), **sucesso**
("Download iniciado: <nome-do-arquivo>", lido de `Content-Disposition`),
**erro 401** ("Sua sessão expirou. Entre novamente para baixar seus dados." com
link para `/login`) e **erro 500/rede** ("Não foi possível gerar a exportação.
Tente novamente.", com o link reabilitado). Tabelas sem registros geram um
arquivo apenas com o cabeçalho, e a tela avisa isso.

### 6.2 Navegação e feedback visual

- **Celular (<768px)**: barra inferior fixa com os atalhos **Início, Gastos,
  Entradas e Cartões** + botão **"Mais"**, que abre o menu completo em tela
  cheia (todas as rotas + "Sair"); fecha ao **escolher um item** (o clique
  navega e o menu sai da frente), com **Escape** ou no botão **"Fechar
  menu"**. O conteúdo principal reserva espaço para a barra não sobrepor
  nada. A aba ativa ganha **pill** na cor do acento e o **ícone em versão
  sólida** (preenchida, com detalhes recortados); as demais usam a versão
  de traço.
- **Tablet/desktop (≥768px)**: menu lateral recolhível; a preferência
  (recolhido/expandido) é lembrada entre sessões.
- **Feedback visual**: mensagens de erro/sucesso usam o banner único — erro é
  anunciado imediatamente (`role="alert"`); sucesso/info são anunciados com
  `aria-live="polite"`. O `%` do herói conta de 0 até o valor com animação
  suave; os cards das zonas do dashboard entram em cascata (fade + deslize
  curto), os skeletons usam **shimmer** e a troca de tema transiciona as
  superfícies — tudo desativado quando o sistema pede menos movimento
  (`prefers-reduced-motion`). A barra de progresso anima a largura na
  troca de mês.
- **Tendência no herói** (sparkline): o card principal exibe uma linha com os
  percentuais dos meses anteriores e o atual (ponto final), na **base renda**
  apenas — no modo `VARIABLE_BUDGET` (§4.9) e na prévia de ciclo futuro o
  sparkline não aparece (bases diferentes). Decorativo (`aria-hidden`): o
  significado fica no feedback comparativo do rodapé. Menos de 2 pontos não
  desenha nada.
- **Formulários**: todos os campos de texto/seleção usam a mesma aparência
  (`src/components/ui/field.ts`) — fonte de **16px** no valor digitado (o iOS
  aplica zoom automático ao focar campos menores, o que "pulava" a tela no
  celular), alvo de toque de ~44px no celular e foco pelo mesmo anel esmeralda
  em todo o app. Erros de campo são anunciados junto ao campo com o mesmo
  padrão tipográfico.
- **Modais do dashboard** (lançamento rápido e ajuste de fatura): ao abrir, o
  foco vai para o diálogo; o Tab circula apenas dentro dele e, ao fechar, o
  foco volta para o botão que abriu (funciona para teclado e leitor de tela).
- **Tipografia e marca**: fonte Inter (auto-hospedada, funciona offline);
  valores numéricos grandes usam dígitos tabulares. A marca **FinFam** — a
  **moeda com coração** (círculo na cor do acento com um coração recortado
  no centro, `BrandMark`) — aparece no login, na barra do menu e no trilho
  lateral; os ícones do PWA (manifest, máscara e apple-touch) usam o mesmo
  desenho, gerado por `npm run icons` a partir de `public/icons/icon.svg`.

### 6.3 Manual de uso (`/ajuda`)

`/ajuda` é o manual completo do FinFam, autenticado como as demais telas e
renderizado no servidor (sem JavaScript de cliente). A página reúne:

- **"Antes de começar"**: navegação no celular (atalhos + **Mais**) e no
  desktop (trilho recolhível), instalação do PWA (`InstallAppButton`), **Sair**
  e o tema/cor de destaque.
- **11 seções de tela**, nesta ordem: `login`, `dashboard`, `entradas`,
  `saidas`, `gastos`, `compras`, `cartoes`, `historico`, `configuracoes`,
  `ajuda` e `offline`. Cada uma traz **Objetivo**, **Como acessar** (rota +
  caminho na navegação), **Passo a passo** (≥ 3 passos), **Campos e ações**,
  **Estados vazios e de erro**, **Dica** e ao menos um print com `alt`
  descritivo.
- **Índice do manual** com âncoras estáveis (`#tela-<id>`) e link **"Voltar ao
  índice"** em cada seção; o glossário tem o **Índice do glossário** e link
  direto por termo.
- **Glossário preservado**: os 10 termos de `src/lib/glossary.ts` mantêm
  títulos, definições, exemplos e as âncoras (`#ciclo`,
  `#percentual-consumido`, etc.) usadas pelos links "Saiba mais" dos cards.

O conteúdo vem de `src/lib/help.ts` (puro, testado em `help.test.ts`). Os
prints ficam em `public/docs/screens/` e são servidos pelo próprio app, sem
CDN/otimizador. O procedimento de regeneração (banco dedicado com seed,
viewport/tema, rota → arquivo e validação) está em `docs/PRINTS_AJUDA.md`.

## 7. Requisitos não funcionais

- **PWA**: instalável, com manifest e service worker. O botão **"Instalar
  app"** (barra do menu no celular; rodapé do menu no desktop) captura
  `beforeinstallprompt` e dispara o diálogo nativo — necessário porque o aviso
  automático do Chrome é suprimido após algumas exibições/dispensas e não
  reaparece após desinstalar. Sem o sinal (ex.: iOS Safari) o botão não
  renderiza e o caminho é o menu do navegador; instalado (standalone), o botão
  some.
- **Responsivo**: prioridade para tablet (paisagem) e desktop. O PWA **não
  trava a orientação** (o manifesto não declara `orientation`): no celular ele
  abre na posição do aparelho, em vez de forçar paisagem.
- **Aparência (tema claro/escuro)**: a família escolhe **Sistema, Claro ou
  Escuro** em `/configuracoes`; o padrão é seguir o sistema. A preferência é
  persistida no dispositivo (`localStorage`) e aplicada antes do primeiro
  paint (sem flash de tema errado). Com "Sistema", o app acompanha a troca de
  tema do sistema operacional.
- **Cor de destaque (temas de acento)**: além do modo, a família escolhe o
  tema de acento em `/configuracoes`: **Neon 8-bit (padrão), Índigo, Violeta,
  Rosa e Petróleo**. Os temas Índigo/Violeta/Rosa/Petróleo mudam só a cor
  primária (ações, foco, links, seleção) e o brilho ambiente do tema escuro —
  **nunca** as cores semânticas de status (verde/âmbar/vermelho/azul), para o
  degradê verde→vermelho do dashboard não mudar de significado.
- **Neon 8-bit (skin cyberpunk)**: o tema padrão é uma skin **escura
  completa** inspirada em 8-bit/Neuromancer — fundo roxo quase preto, **rosa-
  choque** como primário e **verde neon** no status ok (âmbar/ciano no
  atenção/info), **fonte pixel** (Press Start 2P) nos títulos, no `%` do herói
  e na marca, **cantos quadrados** (raio 0), grade CRT + scanlines no fundo e
  glow neon nos cards. Os status continuam semânticos (verde=ok, âmbar=
  atenção, rosa=crítico); o herói mantém o degradê de situação.
- A preferência é persistida no dispositivo (`localStorage`, chave
  `finfam-accent`) e aplicada antes do primeiro paint via atributo
  `data-theme` no `<html>`.
- **Valores monetários em R$ no dashboard** (história #224 supersede o "apenas
  %" anterior); o percentual continua sendo o protagonista.
- **Privacidade**: por padrão sem envio para terceiros; tudo no PostgreSQL
  próprio. Exceção restrita aos recursos de IA (ajuda à família, avaliação de
  mês fechado, simulador e diagnóstico de período), que enviam **agregados
  numéricos** à DeepSeek — nunca nomes, descrições ou texto do usuário. A ajuda
  à família recebe o **agregado numérico completo do ciclo** (renda
  fixa/variável, saídas, consumo, percentuais, projeção, dias/janela, orçamento
  livre, diária, snapshots e desvios anônimos); a avaliação de mês fechado
  mantém os 10 campos numéricos + histórico; o simulador envia apenas os números
  da simulação (incluindo `installmentsTotal`, `installmentCents`, o compromisso
  futuro e a meta), nunca descrições ou texto do usuário.
  **Exceção documentada à importação de fatura CSV (história #269):** na
  classificação de títulos da importação trafegam **apenas títulos de lançamento
   e rótulos de categoria** já usados pela família para a DeepSeek, e somente
   nesta função.
  **Exceção documentada ao diagnóstico de período:** o resumo por IA envia
  agregados numéricos, **rótulos de categoria** e identificadores opacos de
  ações/alertas (`lever-0`, `anomaly-1`); nunca nomes de estabelecimentos,
  descrições, nomes de contas fixas ou metas. Nenhum outro dado pessoal ou
  agregado sai do sistema.
- **Exportação local e portabilidade**: "Baixar meus dados" em `/configuracoes`
  gera e baixa os arquivos **localmente**, sem enviar dados a terceiros. O JSON
  completo e os CSVs por tabela (via `/api/export`) incluem todas as tabelas
  persistidas do domínio e nunca expõem segredos de ambiente (`FINFAM_USER`,
  `FINFAM_PASS`, `FINFAM_SESSION_SECRET`).
- **Acessibilidade**: contraste adequado mesmo com fundo colorido; gráficos e
  estados usam `role`/`aria-label`/`aria-live` e rótulos textuais.

## 8. Fora de escopo (por agora)

- Múltiplos usuários/perfis e permissões.
- Open Finance / importação bancária automática. (A importação **manual** de
  fatura de cartão via CSV no padrão do Nubank está **dentro** do escopo —
  história #269, §3.4.)
- Notificações push.
- Aplicativo nativo.

## 9. Glossário de unidades

- Valores monetários são armazenados em **centavos** (`Int`), evitando erros de
  ponto flutuante.
- **Datas de negócio** (`date`, `purchaseDate`) são gravadas como **meia-noite
  no fuso da família**: as rotas de CRUD normalizam o payload na fronteira
  (`familyMidnight`, `src/lib/time.ts`) e as telas leem o dia da própria string
  ISO — a competência de fatura não depende do fuso do servidor (UTC no
  deploy) nem do navegador (BRT). Sem isso, uma compra de 02/12 num cartão
  que fecha dia 1 era alocada na fatura de dezembro pelo painel de
  `/cartoes` e de janeiro pelo dashboard.
- Percentuais são derivados, nunca armazenados como fonte de verdade (exceto
  cache de histórico, se necessário).
- A **meta de economia** é um valor único atual em centavos (`AppSettings`), sem
  histórico versionado; é aplicada retroativamente aos meses fechados (§4.8).
- "Guardado realizado" é sempre `G` (§4.8), não o orçamento variável inteiro.
- O **modo de consumo do ciclo** (`AppSettings.consumptionMode`) é um valor único
  atual, `INCOME` (default) ou `VARIABLE_BUDGET`, sem histórico versionado; só
  altera o card principal da Home (§4.9), não snapshots nem histórico.
