/**
 * View model puro dos valores em R$ do card principal ("Renda do mês
 * consumida"): quanto entra, quanto já saiu, quanto sobra e a projeção de
 * fechamento do mês.
 *
 * Nenhuma função aqui acessa banco ou rede — só formata os centavos já
 * calculados por `computeFinanceStatus`, o que torna os textos exatos
 * testáveis sem DOM (ver month-spend.test.ts). O `%` protagonista continua
 * sendo a fonte de verdade; estes rótulos apenas o decompõem em dinheiro.
 */

import { formatCents } from "./money";
import { todaySpendableCents, type DailyAllowance } from "./cycle";

export type MonthSpendStatKey =
  | "income"
  | "consumed"
  | "available"
  | "projection"
  | "daily"
  | "daily-goal";

export interface MonthSpendStat {
  key: MonthSpendStatKey;
  label: string;
  value: string;
  /** Texto auxiliar curto, ou `null` quando não há o que acrescentar. */
  detail: string | null;
}

export interface MonthSpendStatsInput {
  incomeCents: number;
  /** Consumo do mês (fixas + fatura + avulsos), mesma base do `%`. */
  consumedCents: number;
  /** Projeção de fechamento em centavos (`FinanceStatus.projectedCents`). */
  projectedCents: number;
  /** Percentual já arredondado exibido no card (0..∞). */
  consumedPercent: number;
}

/**
 * Valores úteis do mês na ordem de leitura: quanto entra, quanto já saiu,
 * quanto sobra (ou quanto estourou) e quanto deve sair até o fim do mês no
 * ritmo atual. Sempre retorna as 4 posições, na mesma ordem, para o layout
 * não pular de lugar.
 */
export function buildMonthSpendStats(
  input: MonthSpendStatsInput,
): MonthSpendStat[] {
  const income = Math.max(input.incomeCents, 0);
  const consumed = Math.max(input.consumedCents, 0);
  const remaining = income - consumed;

  const available: MonthSpendStat =
    remaining >= 0
      ? {
          key: "available",
          label: "Ainda disponível",
          value: formatCents(remaining),
          detail: null,
        }
      : {
          key: "available",
          label: "Estourado em",
          value: formatCents(-remaining),
          detail: null,
        };

  return [
    {
      key: "income",
      label: "Renda do ciclo",
      value: formatCents(income),
      detail: null,
    },
    {
      key: "consumed",
      label: "Já consumido",
      value: formatCents(consumed),
      detail: `${Math.round(input.consumedPercent)}% da renda`,
    },
    available,
    {
      key: "projection",
      label: "Projeção até o fim do ciclo",
      value: formatCents(Math.max(input.projectedCents, 0)),
      detail: null,
    },
  ];
}

export interface DailyAllowanceStatsInput {
  /** Cenário com a meta (ou sem meta, quando não há meta configurada). */
  allowance: DailyAllowance;
  /** Cenário sem a meta; presente apenas quando há meta (> 0). */
  withoutGoal?: DailyAllowance | null;
  /** Só o ciclo corrente mostra o valor de hoje. */
  showToday: boolean;
  /** Meta do ciclo em centavos; `0`/ausente = sem tile Meta/Atual. */
  goalCents?: number;
  /** Guardado realizado até agora em centavos; default `0`. */
  savedCents?: number;
}

/**
 * Tiles da diária do card principal:
 *
 * 1. `Por dia` — diária **planejada** (efetiva) do cenário sem a meta, com o
 *    valor de hoje entre parênteses quando é o ciclo corrente. Usa a diária
 *    **dinâmica** no parêntese, pois é ela que atualiza dia a dia.
 * 2. `Meta/Atual` — meta do ciclo / guardado realizado, exibido só com meta
 *    (`> 0`) e quando o cenário sem meta existe.
 */
export function buildDailyAllowanceStats(
  input: DailyAllowanceStatsInput,
): MonthSpendStat[] {
  const base = input.withoutGoal ?? input.allowance;
  const goalCents = Math.max(input.goalCents ?? 0, 0);
  const savedCents = Math.max(input.savedCents ?? 0, 0);

  const todayDetail =
    input.showToday && base.hasData
      ? `(Hoje: ${formatCents(
          todaySpendableCents({
            freeBudgetCents: base.freeBudgetCents,
            dailyCents: base.dailyCents,
            remainingDays: base.remainingDays,
          }),
        )})`
      : null;

  const stats: MonthSpendStat[] = [
    {
      key: "daily",
      label: "Por dia",
      value: formatCents(base.effectiveDailyCents),
      detail: todayDetail,
    },
  ];

  if (input.withoutGoal && goalCents > 0) {
    stats.push({
      key: "daily-goal",
      label: "Meta/Atual",
      value: `${formatCents(goalCents)} / ${formatCents(savedCents)}`,
      detail: null,
    });
  }

  return stats;
}
