/**
 * Lógica pura do ciclo financeiro e da diária restante.
 *
 * Nenhuma função aqui acessa banco de dados ou rede — apenas aritmética de
 * calendário (ciente do fuso da família, ver `time.ts`) e de centavos, o que as
 * torna facilmente testáveis (ver cycle.test.ts).
 *
 * Definições (ver história #225):
 * - Ciclo com `cycleStartDay = d`: começa no dia `d` de um mês e termina no dia
 *   `d−1` do mês seguinte. `cycleKey` é o mês do início (`YYYY-MM`).
 * - `d = 1` ⇒ ciclo = mês calendário (comportamento anterior preservado).
 * - `remainingDays` conta o próprio dia corrente e o último dia do ciclo
 *   (inclusive). Ex.: `d = 20` e hoje `2026-03-25` ⇒ `26`.
 * - Diária restante: `(renda − obrigações − gastos avulsos) / dias`,
 *   arredondada para centavos. **Pode ser negativa**: quando o ciclo já foi
 *   estourado, o valor negativo diz quanto a mais está sendo gasto por dia.
 */
import { formatCents } from "./money";
import { resolveTimeZone, zonedDateParts, zonedTimeToUtc } from "./time";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CycleWindow {
  /** Mês de início do ciclo (YYYY-MM). */
  cycleKey: string;
  /** Meia-noite do primeiro dia do ciclo. */
  start: Date;
  /** Último dia do ciclo (inclusive), à meia-noite. */
  end: Date;
  /** Meia-noite do primeiro dia do ciclo seguinte (limite exclusivo). */
  nextStart: Date;
  /** Dia do mês em que o ciclo começa. */
  startDay: number;
}

function calendarDayUtc(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Janela do ciclo que contém `referenceDate`.
 *
 * Quando o dia de referência é anterior a `cycleStartDay`, o ciclo corrente
 * começou no mês anterior.
 */
export function cycleWindow(
  referenceDate: Date,
  cycleStartDay: number,
  timeZone: string = resolveTimeZone(),
): CycleWindow {
  const { year, month, day } = zonedDateParts(referenceDate, timeZone);

  let startYear = year;
  let startMonth = month;
  if (day < cycleStartDay) {
    startMonth -= 1;
    if (startMonth < 1) {
      startMonth = 12;
      startYear -= 1;
    }
  }

  const nextStartYear = startMonth === 12 ? startYear + 1 : startYear;
  const nextStartMonth = startMonth === 12 ? 1 : startMonth + 1;

  const start = zonedTimeToUtc(startYear, startMonth, cycleStartDay, timeZone);
  const nextStart = zonedTimeToUtc(
    nextStartYear,
    nextStartMonth,
    cycleStartDay,
    timeZone,
  );
  const endCalendar = new Date(
    calendarDayUtc(nextStartYear, nextStartMonth, cycleStartDay) - DAY_MS,
  );
  const end = zonedTimeToUtc(
    endCalendar.getUTCFullYear(),
    endCalendar.getUTCMonth() + 1,
    endCalendar.getUTCDate(),
    timeZone,
  );

  return {
    cycleKey: `${startYear}-${pad2(startMonth)}`,
    start,
    end,
    nextStart,
    startDay: cycleStartDay,
  };
}

/**
 * Janela do ciclo identificado pelo mês de início (`cycleKey`, YYYY-MM).
 * Espelha `cycleWindow` para uma chave explícita (histórico/navegação por
 * ciclo, sem depender de uma data de referência).
 */
export function cycleWindowForKey(
  cycleKey: string,
  cycleStartDay: number,
  timeZone: string = resolveTimeZone(),
): CycleWindow {
  const [year, month] = cycleKey.split("-").map(Number);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  const start = zonedTimeToUtc(year, month, cycleStartDay, timeZone);
  const nextStart = zonedTimeToUtc(
    nextYear,
    nextMonth,
    cycleStartDay,
    timeZone,
  );
  const endCalendar = new Date(
    calendarDayUtc(nextYear, nextMonth, cycleStartDay) - DAY_MS,
  );
  const end = zonedTimeToUtc(
    endCalendar.getUTCFullYear(),
    endCalendar.getUTCMonth() + 1,
    endCalendar.getUTCDate(),
    timeZone,
  );

  return { cycleKey: `${year}-${pad2(month)}`, start, end, nextStart, startDay: cycleStartDay };
}

/** Último dia do mês de `year`/`month` (1-based). */
function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Intervalo legível da janela, sem o ano: `15/09 a 14/10`. Usado ao lado do
 * mês de início do ciclo para que a moldura (dia 15 → dia 14) fique explícita.
 */
export function cycleRangeLabel(
  cycle: CycleWindow,
  timeZone: string = resolveTimeZone(),
): string {
  const start = zonedDateParts(cycle.start, timeZone);
  const end = zonedDateParts(cycle.end, timeZone);
  const dd = (value: number) => String(value).padStart(2, "0");
  return `${dd(start.day)}/${dd(start.month)} a ${dd(end.day)}/${dd(end.month)}`;
}

/**
 * Ocorrência do dia-do-mês `day` (ex.: vencimento 20) dentro da janela do
 * ciclo, como instante (meia-noite no fuso da família). O dia é limitado ao
 * tamanho do mês (dia 31 em mês de 30 vence no dia 30). Cada janela contém no
 * máximo uma ocorrência; `null` quando o dia — mesmo limitado — não cai nela.
 */
export function dayInCycleWindow(
  cycle: CycleWindow,
  day: number,
  timeZone: string = resolveTimeZone(),
): Date | null {
  const start = zonedDateParts(cycle.start, timeZone);
  const nextYear = start.month === 12 ? start.year + 1 : start.year;
  const nextMonth = start.month === 12 ? 1 : start.month + 1;
  const candidates: Array<[number, number]> = [
    [start.year, start.month],
    [nextYear, nextMonth],
  ];

  for (const [year, month] of candidates) {
    const clamped = Math.min(Math.max(Math.trunc(day), 1), lastDayOfMonth(year, month));
    const instant = zonedTimeToUtc(year, month, clamped, timeZone);
    if (instant.getTime() >= cycle.start.getTime() && instant.getTime() < cycle.nextStart.getTime()) {
      return instant;
    }
  }
  return null;
}

/**
 * Dia do ciclo (1-based) de `date`: `1` no primeiro dia, `n` no último. `0`
 * para instantes anteriores ao início (e para datas posteriores ao fim não há
 * limite aqui — o retorno pode passar de `n`; o chamador compara com o total).
 */
export function cycleDayNumber(
  date: Date,
  cycle: CycleWindow,
  timeZone: string = resolveTimeZone(),
): number {
  const start = zonedDateParts(cycle.start, timeZone);
  const target = zonedDateParts(date, timeZone);
  const diff = Math.round(
    (calendarDayUtc(target.year, target.month, target.day) -
      calendarDayUtc(start.year, start.month, start.day)) /
      DAY_MS,
  );
  return diff + 1;
}

/** Total de dias da janela (28–31). */
export function cycleLengthDays(
  cycle: CycleWindow,
  timeZone: string = resolveTimeZone(),
): number {
  const start = zonedDateParts(cycle.start, timeZone);
  const next = zonedDateParts(cycle.nextStart, timeZone);
  return Math.round(
    (calendarDayUtc(next.year, next.month, next.day) -
      calendarDayUtc(start.year, start.month, start.day)) /
      DAY_MS,
  );
}

/**
 * Dias até o início da janela (0 quando o ciclo já começou ou passou). Usado
 * pela pré-visualização de ciclo futuro ("O ciclo começa em N dias").
 */
export function daysUntilCycleStart(
  cycle: CycleWindow,
  now: Date,
  timeZone: string = resolveTimeZone(),
): number {
  const start = zonedDateParts(cycle.start, timeZone);
  const target = zonedDateParts(now, timeZone);
  const diff = Math.round(
    (calendarDayUtc(start.year, start.month, start.day) -
      calendarDayUtc(target.year, target.month, target.day)) /
      DAY_MS,
  );
  return Math.max(diff, 0);
}

/**
 * Rótulo do contador do card principal quando o ciclo ainda não começou.
 * Ex.: "O ciclo começa em 30 dias".
 */
export function cycleStartCountdownLabel(days: number): string {
  if (days <= 0) return "O ciclo começa hoje";
  if (days === 1) return "O ciclo começa amanhã";
  return `O ciclo começa em ${days} dias`;
}

/**
 * Dias restantes do ciclo, contando o próprio dia e o último dia (inclusive).
 * Nunca negativo: um instante posterior ao fim do ciclo retorna `0`.
 */
export function remainingCycleDays(
  now: Date,
  cycleStartDay: number,
  timeZone: string = resolveTimeZone(),
): number {
  const window = cycleWindow(now, cycleStartDay, timeZone);
  const today = zonedDateParts(now, timeZone);
  const last = zonedDateParts(window.end, timeZone);
  const diff = Math.round(
    (calendarDayUtc(last.year, last.month, last.day) -
      calendarDayUtc(today.year, today.month, today.day)) /
      DAY_MS,
  );
  return Math.max(diff + 1, 0);
}

/**
 * Dias do ciclo já decorridos, contando o próprio dia (inclusive). Nunca
 * negativo. Ex.: ciclo começando no dia 20 e hoje 25/03 ⇒ 6.
 */
export function elapsedCycleDays(
  now: Date,
  cycleStartDay: number,
  timeZone: string = resolveTimeZone(),
): number {
  const window = cycleWindow(now, cycleStartDay, timeZone);
  const start = zonedDateParts(window.start, timeZone);
  const today = zonedDateParts(now, timeZone);
  const diff = Math.round(
    (calendarDayUtc(today.year, today.month, today.day) -
      calendarDayUtc(start.year, start.month, start.day)) /
      DAY_MS,
  );
  return Math.max(diff + 1, 0);
}

/**
 * Divide o orçamento livre em centavos pelos dias restantes, arredondando para
 * centavos. `freeBudgetCents` pode ser negativo (ciclo estourado): nesse caso a
 * diária também fica negativa e informa o excesso diário. `remainingDays <= 0`
 * devolve o próprio orçamento (último dia do ciclo) sem dividir por zero.
 */
export function dailyCentsForBudget(
  freeBudgetCents: number,
  remainingDays: number,
): number {
  if (remainingDays <= 0) return Math.round(freeBudgetCents);
  const daily = Math.round(freeBudgetCents / remainingDays);
  // Normaliza `-0` (sobra de arredondamento) para `0` — comparações estritas
  // com `Object.is` distinguiriam os dois.
  return daily === 0 ? 0 : daily;
}

export interface TodaySpendableInput {
  /** Orçamento livre do ciclo em centavos (nunca negativo). */
  freeBudgetCents: number;
  /** Diária do ciclo em centavos; negativa quando o ciclo foi estourado. */
  dailyCents: number;
  /** Dias restantes do ciclo, contando hoje. */
  remainingDays: number;
}

/**
 * Quanto ainda pode ser gasto hoje preservando a diária para os dias restantes
 * do ciclo. É o orçamento livre descontadas as diárias dos dias que ainda vêm
 * (`remainingDays - 1`), com piso em zero:
 * `max(0, freeBudgetCents - dailyCents * (remainingDays - 1))`.
 *
 * No último dia (`remainingDays <= 1`) todo o orçamento livre pode ser gasto.
 * Ciclo estourado (`dailyCents < 0`) ou esgotado resulta em `0` — nunca negativo.
 */
export function todaySpendableCents(input: TodaySpendableInput): number {
  if (input.dailyCents < 0) return 0;
  if (input.remainingDays <= 1) return Math.max(input.freeBudgetCents, 0);
  const remaining =
    input.freeBudgetCents - input.dailyCents * (input.remainingDays - 1);
  return Math.max(remaining, 0);
}

export interface DailyAllowanceInput {
  incomeCents: number;
  obligationsCents: number;
  variableSpentCents: number;
  cycleStartDay: number;
  now: Date;
  timeZone?: string;
}

export interface DailyAllowance {
  /** Diária dinâmica do ciclo em centavos. Negativa quando foi estourado. */
  dailyCents: number;
  /** Diária planejada do ciclo: orçamento cheio ÷ dias da janela. */
  plannedDailyCents: number;
  /** Diária exibida: planejada enquanto dentro do ritmo; senão `min(planejada, dinamica)`. */
  effectiveDailyCents: number;
  /** Orçamento livre do ciclo em centavos (nunca negativo). */
  freeBudgetCents: number;
  /** Dias restantes do ciclo (contando hoje). */
  remainingDays: number;
  /** Gastos avulsos já feitos dentro do ciclo (mesma janela do orçamento). */
  variableSpentCents: number;
  /** Dias do ciclo já decorridos, contando hoje (≥ 0). */
  elapsedDays: number;
  /** Há renda ou obrigações cadastradas no ciclo? */
  hasData: boolean;
  window: CycleWindow;
}

/**
 * Calcula a diária restante do ciclo atual.
 *
 * `hasData` distingue "sem dados do ciclo" (nenhuma renda/obrigação) de um
 * orçamento realmente esgotado (`freeBudgetCents <= 0` sem ser `hasData`).
 *
 * `freeBudgetCents` fica em `0` quando o ciclo estourou (é o orçamento
 * disponível), mas `dailyCents` segue para negativo: é o excesso diário, que o
 * card exibe para o usuário ver quanto gasta a mais por dia.
 */
export function dailyAllowanceCents(
  input: DailyAllowanceInput,
): DailyAllowance {
  const timeZone = input.timeZone ?? resolveTimeZone();
  const incomeCents = Math.max(input.incomeCents, 0);
  const obligationsCents = Math.max(input.obligationsCents, 0);
  const variableSpentCents = Math.max(input.variableSpentCents, 0);

  const rawFreeBudgetCents =
    incomeCents - obligationsCents - variableSpentCents;
  const freeBudgetCents = Math.max(rawFreeBudgetCents, 0);
  const remainingDays = remainingCycleDays(
    input.now,
    input.cycleStartDay,
    timeZone,
  );
  const elapsedDays = elapsedCycleDays(
    input.now,
    input.cycleStartDay,
    timeZone,
  );
  const window = cycleWindow(input.now, input.cycleStartDay, timeZone);
  const windowDays = cycleLengthDays(window, timeZone);

  // A diária planejada é o orçamento cheio do ciclo dividido pela janela
  // inteira. Ela é constante no ciclo; a efetiva nunca sobe acima dela.
  const plannedBudgetCents = Math.max(incomeCents - obligationsCents, 0);
  const plannedDailyCents = dailyCentsForBudget(
    plannedBudgetCents,
    windowDays,
  );
  const dailyCents = dailyCentsForBudget(rawFreeBudgetCents, remainingDays);
  // "No ritmo" usa a mesma referência do restante do dashboard: o gasto do
  // próprio dia conta como decorrido (`elapsedDays` inclusive). Enquanto o
  // consumo variável não passa de `planejada × elapsedDays`, a efetiva fica
  // parada na planejada; só acima disso ela acompanha a diária dinâmica.
  const withinPace =
    plannedDailyCents > 0 &&
    variableSpentCents <= plannedDailyCents * elapsedDays;
  const effectiveCandidate = withinPace
    ? plannedDailyCents
    : Math.min(plannedDailyCents, dailyCents);
  // Normaliza `-0` (sobra de arredondamento) para `0`.
  const effectiveDailyCents = effectiveCandidate === 0 ? 0 : effectiveCandidate;

  return {
    dailyCents,
    plannedDailyCents,
    effectiveDailyCents,
    freeBudgetCents,
    remainingDays,
    variableSpentCents,
    elapsedDays,
    hasData: incomeCents > 0 || obligationsCents > 0,
    window,
  };
}

export interface DailyAllowanceScenariosInput {
  incomeCents: number;
  fixedExpensesCents: number;
  /** Meta de economia do ciclo; `null`/`0` desligam o comparativo. */
  savingsGoalCents: number | null;
  variableSpentCents: number;
  cycleStartDay: number;
  now: Date;
  timeZone?: string;
}

export interface DailyAllowanceScenarios {
  /** Cenário com a meta reservada antes da diária (`obrigações = fixas + meta`). */
  withGoal: DailyAllowance;
  /** Cenário sem a meta (`obrigações = fixas`). */
  withoutGoal: DailyAllowance;
  /** Meta efetiva do comparativo; `null` quando não há meta (> 0). */
  goalCents: number | null;
}

/**
 * Diária do ciclo em dois cenários: reservando a meta antes de calcular o que
 * sobra por dia (`withGoal`) e considerando apenas as saídas fixas
 * (`withoutGoal`). Sem meta (ou meta `<= 0`) os dois cenários são idênticos.
 *
 * `hasData` é derivado dos dados-base (renda/fixas, **sem** somar a meta), para
 * que "sem dados do ciclo" continue igual nos dois cenários: configurar uma
 * meta não pode inventar dados do ciclo.
 */
export function dailyAllowanceScenarios(
  input: DailyAllowanceScenariosInput,
): DailyAllowanceScenarios {
  const timeZone = input.timeZone ?? resolveTimeZone();
  const base = {
    incomeCents: input.incomeCents,
    variableSpentCents: input.variableSpentCents,
    cycleStartDay: input.cycleStartDay,
    now: input.now,
    timeZone,
  };

  const withoutGoal = dailyAllowanceCents({
    ...base,
    obligationsCents: input.fixedExpensesCents,
  });

  const goalCents =
    input.savingsGoalCents !== null && input.savingsGoalCents > 0
      ? input.savingsGoalCents
      : null;
  if (goalCents === null) {
    return { withGoal: withoutGoal, withoutGoal, goalCents: null };
  }

  const withGoal = dailyAllowanceCents({
    ...base,
    obligationsCents: input.fixedExpensesCents + goalCents,
  });

  return {
    withGoal: { ...withGoal, hasData: withoutGoal.hasData },
    withoutGoal,
    goalCents,
  };
}

export interface UsualDailySpendInput {
  /** Gastos avulsos (PIX/débito/dinheiro) dentro do ciclo. */
  variableSpentCents: number;
  /**
   * Fatura de cartão do mês calendário corrente. Ela já é contabilizada como
   * obrigação no orçamento livre; aqui entra **também** como consumo, porque a
   * compra no cartão é consumo real (decisão de produto do usuário).
   */
  cardExpensesCents: number;
  /** Dias decorridos do ciclo (contando hoje). */
  elapsedDays: number;
}

/**
 * Consumo médio por dia do ciclo ("ritmo recente" do simulador "posso
 * comprar?"): gastos avulsos + fatura de cartão do mês, divididos pelos dias
 * decorridos do ciclo. `null` quando não há consumo medido ou dias decorridos.
 */
export function usualDailySpendCents(
  input: UsualDailySpendInput,
): number | null {
  if (input.elapsedDays <= 0) return null;
  const consumed =
    Math.max(input.variableSpentCents, 0) + Math.max(input.cardExpensesCents, 0);
  if (consumed <= 0) return null;
  return Math.round(consumed / input.elapsedDays);
}

export type DailyAllowanceCardState =
  | "no-data"
  | "exhausted"
  | "over-budget"
  | "last-day"
  | "ready";

export interface DailyAllowanceCard {
  state: DailyAllowanceCardState;
  dailyCents: number;
  remainingDays: number;
  /** Ex.: `R$ 125,00`. */
  value: string;
  /** Ex.: `R$ 125,00 por dia`. */
  label: string;
  /** Ex.: `26 dias restantes no ciclo`. */
  detail: string;
  /** Janela do ciclo. Ex.: `Ciclo financeiro · início dia 20`. */
  periodLabel: string;
  /**
   * Saldo restante do ciclo. Ex.: `Ainda tem R$ 3.250,00 até o fim do ciclo`.
   * Vazio sem dados ou com orçamento livre zerado (esgotado/estourado).
   */
  freeBudgetLabel: string;
  /** Quanto ainda pode ser gasto hoje, em centavos (≥ 0). */
  todayCents: number;
  /**
   * Ex.: `Hoje você pode gastar R$ 125,00` (sem meta) ou
   * `Hoje com a meta: R$ 125,00` (com meta). Vazio sem dados ou quando a linha
   * de hoje está oculta (prévia de ciclo futuro).
   */
  todayLabel: string;
  /**
   * Comparativo sem a meta. Ex.: `Sem a meta: R$ 150,00 por dia`. Vazio quando
   * não há meta ou não há dados do ciclo.
   */
  semGoalLabel: string;
  /**
   * Comparativo de hoje sem a meta. Ex.: `Hoje sem a meta: R$ 150,00`. Vazio
   * quando não há meta, sem dados ou com a linha de hoje oculta.
   */
  todayWithoutGoalLabel: string;
  /** Texto alternativo para leitor de tela / `aria-label`. */
  ariaLabel: string;
}

export interface DailyAllowanceCardOptions {
  /** Exibe a linha "Hoje você pode gastar..." (padrão: `true`). */
  showToday?: boolean;
  /**
   * Cenário sem a meta (só as saídas fixas). Quando informado, o card passa a
   * exibir o comparativo "com meta × sem meta" e o rótulo de hoje vira
   * "Hoje com a meta: ...". Deve ser omitido quando não há meta.
   */
  withoutGoal?: DailyAllowance;
}

/** Rótulo da janela do ciclo a partir do dia de início. */
function cyclePeriodLabel(startDay: number): string {
  if (startDay === 1) {
    return "Ciclo financeiro · início dia 1 (coincide com o mês)";
  }
  return `Ciclo financeiro · início dia ${startDay}`;
}

/**
 * Estado de exibição do card "Pode gastar por dia". Função pura para que os
 * textos exatos sejam testáveis (o projeto não possui test runner de DOM).
 */
export function dailyAllowanceCard(
  allowance: DailyAllowance,
  options: DailyAllowanceCardOptions = {},
): DailyAllowanceCard {
  const periodLabel = cyclePeriodLabel(allowance.window.startDay);
  const showToday = options.showToday ?? true;
  const withoutGoal = options.withoutGoal;
  // O comparativo só faz sentido quando há uma meta configurada (cenário sem
  // meta informado) e dados-base do ciclo.
  const compareGoal = withoutGoal !== undefined && allowance.hasData;
  // Só exibe o saldo com orçamento livre de fato: esgotado/estourado já têm o
  // detalhe do estado, e "Ainda tem R$ 0,00" contradiz a diária negativa.
  const freeBudgetLabel =
    allowance.hasData && allowance.freeBudgetCents > 0
      ? `Ainda tem ${formatCents(allowance.freeBudgetCents)} até o fim do ciclo`
      : "";

  // A linha "Hoje" depende dos valores já calculados do ciclo, sem consulta
  // extra: só aparece com dados e quando não é uma prévia de ciclo futuro.
  const todayCents =
    allowance.hasData && showToday
      ? todaySpendableCents({
          freeBudgetCents: allowance.freeBudgetCents,
          dailyCents: allowance.dailyCents,
          remainingDays: allowance.remainingDays,
        })
      : 0;
  const todayLabel =
    allowance.hasData && showToday
      ? compareGoal
        ? `Hoje com a meta: ${formatCents(todayCents)}`
        : `Hoje você pode gastar ${formatCents(todayCents)}`
      : "";

  const semGoalLabel =
    compareGoal && withoutGoal
      ? `Sem a meta: ${formatCents(withoutGoal.effectiveDailyCents)} por dia`
      : "";
  const todayWithoutGoalCents =
    compareGoal && withoutGoal && showToday
      ? todaySpendableCents({
          freeBudgetCents: withoutGoal.freeBudgetCents,
          dailyCents: withoutGoal.dailyCents,
          remainingDays: withoutGoal.remainingDays,
        })
      : 0;
  const todayWithoutGoalLabel =
    compareGoal && withoutGoal && showToday
      ? `Hoje sem a meta: ${formatCents(todayWithoutGoalCents)}`
      : "";

  // Sufixo do aria-label: inclui o valor de hoje (com e sem meta) antes do
  // rótulo do período.
  const todaySuffix = [todayLabel, todayWithoutGoalLabel]
    .filter(Boolean)
    .join(". ");
  const ariaSuffix = todaySuffix
    ? `${todaySuffix}. ${periodLabel}`
    : periodLabel;

  if (!allowance.hasData) {
    const value = "Sem dados do ciclo";
    return {
      state: "no-data",
      dailyCents: 0,
      remainingDays: allowance.remainingDays,
      value,
      label: value,
      detail: "",
      periodLabel,
      freeBudgetLabel,
      todayCents,
      todayLabel,
      semGoalLabel,
      todayWithoutGoalLabel,
      ariaLabel: `Pode gastar por dia: ${value}. ${ariaSuffix}`,
    };
  }

  if (allowance.effectiveDailyCents < 0) {
    // Ciclo estourado: a diária negativa diz quanto a mais está sendo gasto
    // por dia para fechar o ciclo no azul de novo.
    const value = formatCents(allowance.effectiveDailyCents);
    return {
      state: "over-budget",
      dailyCents: allowance.effectiveDailyCents,
      remainingDays: allowance.remainingDays,
      value,
      label: `${value} por dia`,
      detail: "Orçamento do ciclo estourado",
      periodLabel,
      freeBudgetLabel,
      todayCents,
      todayLabel,
      semGoalLabel,
      todayWithoutGoalLabel,
      ariaLabel: `Pode gastar por dia: ${value}. Orçamento do ciclo estourado. ${ariaSuffix}`,
    };
  }

  if (allowance.freeBudgetCents <= 0) {
    const value = formatCents(0);
    return {
      state: "exhausted",
      dailyCents: 0,
      remainingDays: allowance.remainingDays,
      value,
      label: `${value} por dia`,
      detail: "Orçamento do ciclo esgotado",
      periodLabel,
      freeBudgetLabel,
      todayCents,
      todayLabel,
      semGoalLabel,
      todayWithoutGoalLabel,
      ariaLabel: `Pode gastar por dia: ${value}. Orçamento do ciclo esgotado. ${ariaSuffix}`,
    };
  }

  const value = formatCents(allowance.effectiveDailyCents);

  if (allowance.remainingDays <= 1) {
    return {
      state: "last-day",
      dailyCents: allowance.effectiveDailyCents,
      remainingDays: allowance.remainingDays,
      value,
      label: `${value} por dia`,
      detail: "Último dia do ciclo",
      periodLabel,
      freeBudgetLabel,
      todayCents,
      todayLabel,
      semGoalLabel,
      todayWithoutGoalLabel,
      ariaLabel: `Pode gastar por dia: ${value}. Último dia do ciclo. ${ariaSuffix}`,
    };
  }

  return {
    state: "ready",
    dailyCents: allowance.effectiveDailyCents,
    remainingDays: allowance.remainingDays,
    value,
    label: `${value} por dia`,
    detail: `${allowance.remainingDays} dias restantes no ciclo`,
    periodLabel,
    freeBudgetLabel,
    todayCents,
    todayLabel,
    semGoalLabel,
    todayWithoutGoalLabel,
    ariaLabel: `Pode gastar por dia: ${value}, ${allowance.remainingDays} dias restantes no ciclo. ${ariaSuffix}`,
  };
}

/**
 * Rótulo do contador do cabeçalho do dashboard: dias até o fim do ciclo,
 * contando o dia corrente (mesma contagem de `remainingCycleDays`). Ex.: dia
 * 08 com ciclo terminando em 15 ⇒ "8 dias para o fim do ciclo".
 */
export function cycleEndCountdownLabel(days: number): string {
  if (days <= 0) return "Ciclo encerrado";
  if (days === 1) return "Hoje é o último dia do ciclo";
  return `${days} dias para o fim do ciclo`;
}

/**
 * Subtítulo do card principal com o disponível do ciclo — repete exatamente os
 * números do card "Pode gastar por dia" (decisão de produto: um único valor
 * "por dia" no dashboard, já líquido de faturas e avulsos).
 */
export function cycleAvailabilityLabel(allowance: DailyAllowance): string {
  if (!allowance.hasData) return "Sem dados do ciclo.";
  if (allowance.effectiveDailyCents < 0) {
    return `Ciclo estourado: ${formatCents(allowance.effectiveDailyCents)}/dia até o fim do ciclo.`;
  }
  return `Disponível no ciclo: ${formatCents(allowance.freeBudgetCents)} · diária efetiva de ${formatCents(allowance.effectiveDailyCents)}`;
}
