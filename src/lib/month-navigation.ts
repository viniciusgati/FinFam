import { shiftMonthKey } from "./finance";

/** Tempo máximo entre o clique e o mês confirmado antes de virar "stalled". */
export const MONTH_NAV_TIMEOUT_MS = 10_000;

export type MonthNavPhase = "idle" | "pending" | "stalled";

export interface MonthNavRequestInput {
  /** Mês exibido que o usuário quer abrir (ex.: "2026-11"). */
  displayMonth: string;
  /** Deslocamento do dashboard por ciclo (0 ou 1) já usado hoje. */
  queryMonthShift: number;
  /** `monthKey` recebido do servidor (mês confirmado). */
  committedMonth: string;
  /** Requisição em voo (chave de banco em `?mes`), se houver. */
  pendingMonth: string | null;
}

/**
 * Devolve a chave `?mes=YYYY-MM` a navegar, ou `null` quando a navegação deve
 * ser ignorada (mês vazio, igual ao confirmado ou igual ao que já está em voo).
 */
export function monthNavRequest(input: MonthNavRequestInput): string | null {
  const { displayMonth, queryMonthShift, committedMonth, pendingMonth } = input;
  if (!displayMonth) return null;
  const query = shiftMonthKey(displayMonth, -queryMonthShift);
  if (query === committedMonth) return null;
  if (query === pendingMonth) return null;
  return query;
}

export interface MonthNavPhaseInput {
  pendingMonth: string | null;
  committedMonth: string;
  /** Watchdog do componente disparou. */
  stalled: boolean;
}

/** `idle` sem pedido ou com pedido já confirmado; `stalled` no timeout. */
export function monthNavPhase(input: MonthNavPhaseInput): MonthNavPhase {
  const { pendingMonth, committedMonth, stalled } = input;
  if (pendingMonth === null) return "idle";
  if (pendingMonth === committedMonth) return "idle";
  if (stalled) return "stalled";
  return "pending";
}
