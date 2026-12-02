/**
 * Ritmo do **ciclo financeiro**: o % consumido exibido no card principal
 * (ciente do modo — renda do ciclo ou orçamento variável) contra o **ciclo
 * decorrido** (dia 18 de um ciclo de 30 dias = 60%).
 *
 * Motivação: comparar laranjas com laranjas — o % do card principal é da
 * moldura do ciclo, então a referência de tempo também é. Nada aqui acessa
 * banco, rede ou relógio: `percent`/`elapsedDays`/`daysInCycle` chegam prontos
 * do chamador (ver cycle-pace.test.ts).
 */
export interface CyclePaceInput {
  /** % consumido exibido no card principal (mode-aware). */
  percent: number;
  /** Rótulo da base do percentual (ex.: "Renda do ciclo", "Orçamento variável"). */
  basisLabel: string;
  /** Dia do ciclo decorrido, contando hoje (1-based; 0 = antes do início). */
  elapsedDays: number;
  /** Total de dias do ciclo (28–31). */
  daysInCycle: number;
}

export interface CyclePace {
  /** Percentual consumido (piso em 0). */
  percent: number;
  /** Percentual do ciclo decorrido (arredondado, 0–100). */
  elapsedPercent: number;
  /** Percentual ≤ decorrido (empate é dentro). */
  inside: boolean;
}

export function cyclePace(input: CyclePaceInput): CyclePace {
  const daysInCycle = Math.max(input.daysInCycle, 1);
  const elapsedDays = Math.min(
    Math.max(Math.trunc(input.elapsedDays) || 0, 0),
    daysInCycle,
  );
  const elapsedPercent = Math.round((elapsedDays / daysInCycle) * 100);
  const percent = Math.max(0, Number.isFinite(input.percent) ? input.percent : 0);
  return {
    percent,
    elapsedPercent,
    inside: percent <= elapsedPercent,
  };
}

export type CyclePaceCardState = "inside" | "above";

export interface CyclePaceCardView {
  state: CyclePaceCardState;
  title: string;
  /** Largura da barra (0–100; o componente limita em 100 para exibição). */
  percent: number;
  elapsedPercent: number;
  percentLabel: string;
  elapsedLabel: string;
  /** "Dentro do ritmo do ciclo." / "Acima do ritmo do ciclo." */
  paceLabel: string;
  ariaLabel: string;
}

/**
 * Estado de exibição do card "Ritmo do ciclo". Função pura para que os textos
 * exatos sejam testáveis (o projeto não possui test runner de DOM).
 */
export function cyclePaceCardView(
  pace: CyclePace,
  input: CyclePaceInput,
): CyclePaceCardView {
  const title = "Ritmo do ciclo";
  const daysInCycle = Math.max(input.daysInCycle, 1);
  const elapsedDays = Math.min(
    Math.max(Math.trunc(input.elapsedDays) || 0, 0),
    daysInCycle,
  );
  const percentLabel = `${input.basisLabel}: ${pace.percent}% consumido`;
  const elapsedLabel = `Ciclo decorrido: ${pace.elapsedPercent}% · dia ${elapsedDays} de ${daysInCycle}`;
  const paceLabel = pace.inside
    ? "Dentro do ritmo do ciclo."
    : "Acima do ritmo do ciclo.";

  return {
    state: pace.inside ? "inside" : "above",
    title,
    percent: pace.percent,
    elapsedPercent: pace.elapsedPercent,
    percentLabel,
    elapsedLabel,
    paceLabel,
    ariaLabel: `${title}: ${percentLabel}. ${elapsedLabel}. ${paceLabel}`,
  };
}
