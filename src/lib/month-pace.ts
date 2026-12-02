/**
 * Ritmo do **mês calendário** (% consumido do mês × mês decorrido).
 *
 * O dashboard é moldurado pelo ciclo financeiro (§4.1); este módulo replica o
 * mesmo modelo de consumo na moldura do **mês calendário** — renda e consumo
 * do mês, percentual consumido e o percentual do mês já decorrido (dia 15 de
 * 30 = 50%) — para comparar "quanto consumi" com "quanto do mês passou".
 *
 * Nada aqui acessa banco, rede ou relógio: `elapsedDays`/`daysInMonth` chegam
 * prontos do chamador, o que mantém a função pura e testável
 * (ver month-pace.test.ts).
 */
import { formatCents } from "./money";

export interface MonthPaceInput {
  /** Renda do mês (fixa + avulsa) em centavos. */
  incomeCents: number;
  /** Consumo do mês (fixas + avulsos + cartão pela data) em centavos. */
  consumedCents: number;
  /** Dia do mês decorrido, contando hoje (1-based; 0 = mês não começou). */
  elapsedDays: number;
  /** Total de dias do mês calendário (28–31). */
  daysInMonth: number;
}

export interface MonthPace {
  /** Percentual da renda do mês consumida; `null` sem renda. */
  percent: number | null;
  /** Percentual do mês decorrido (arredondado, 0–100). */
  elapsedPercent: number;
  /** Há renda ou consumo no mês? */
  hasData: boolean;
}

export function monthPace(input: MonthPaceInput): MonthPace {
  const daysInMonth = Math.max(input.daysInMonth, 1);
  const elapsedDays = Math.min(Math.max(input.elapsedDays, 0), daysInMonth);
  const elapsedPercent = Math.round((elapsedDays / daysInMonth) * 100);
  const percent =
    input.incomeCents > 0
      ? Math.round((input.consumedCents / input.incomeCents) * 100)
      : null;
  return {
    percent,
    elapsedPercent,
    hasData: input.incomeCents > 0 || input.consumedCents > 0,
  };
}

export type MonthPaceCardState = "no-data" | "inside" | "above";

export interface MonthPaceCardView {
  state: MonthPaceCardState;
  title: string;
  /** Largura da barra (0–100); `null` no estado sem dados. */
  percent: number | null;
  /** Posição do marcador de "mês decorrido" (0–100). */
  elapsedPercent: number;
  percentLabel: string;
  elapsedLabel: string;
  incomeLabel: string;
  consumedLabel: string;
  /** "Dentro do ritmo do mês." / "Acima do ritmo do mês." (vazio sem dados). */
  paceLabel: string;
  ariaLabel: string;
}

/**
 * Estado de exibição do card "Consumo do mês calendário". Função pura para
 * que os textos exatos sejam testáveis (o projeto não tem test runner de DOM).
 */
export function monthPaceCardView(
  pace: MonthPace,
  input: MonthPaceInput,
): MonthPaceCardView {
  const title = "Consumo do mês calendário";
  const elapsedLabel = `Mês decorrido: ${pace.elapsedPercent}% · dia ${Math.min(
    Math.max(input.elapsedDays, 0),
    Math.max(input.daysInMonth, 1),
  )} de ${Math.max(input.daysInMonth, 1)}`;
  const incomeLabel = `Renda do mês: ${formatCents(Math.max(input.incomeCents, 0))}`;
  const consumedLabel = `Consumido do mês: ${formatCents(
    Math.max(input.consumedCents, 0),
  )}`;

  if (!pace.hasData) {
    const percentLabel = "Sem dados do mês";
    return {
      state: "no-data",
      title,
      percent: null,
      elapsedPercent: pace.elapsedPercent,
      percentLabel,
      elapsedLabel,
      incomeLabel,
      consumedLabel,
      paceLabel: "",
      ariaLabel: `${title}: ${percentLabel}. ${elapsedLabel}.`,
    };
  }

  const percent = pace.percent ?? 0;
  const above = pace.percent === null ? false : percent > pace.elapsedPercent;
  const paceLabel = above ? "Acima do ritmo do mês." : "Dentro do ritmo do mês.";
  const percentLabel = `${percent}% da renda do mês consumida`;

  return {
    state: above ? "above" : "inside",
    title,
    percent,
    elapsedPercent: pace.elapsedPercent,
    percentLabel,
    elapsedLabel,
    incomeLabel,
    consumedLabel,
    paceLabel,
    ariaLabel: `${title}: ${percentLabel}. ${elapsedLabel}. ${paceLabel}`,
  };
}
