/**
 * Ritmo do **ciclo financeiro**: o % consumido exibido no card principal
 * (ciente do modo — renda do ciclo ou orçamento variável) contra o **ciclo
 * decorrido** (dia 18 de um ciclo de 30 dias = 60%).
 *
 * Motivação: comparar laranjas com laranjas — o % do card principal é da
 * moldura do ciclo, então a referência de tempo também é. O resultado entra
 * **dentro do card principal** (marcador na barra + veredito), sem card
 * próprio. Nada aqui acessa banco, rede ou relógio: `percent`,
 * `elapsedDays`/`daysInCycle` chegam prontos do chamador (ver
 * cycle-pace.test.ts).
 */
import { formatCents } from "./money";

export interface CyclePaceInput {
  /** % consumido exibido no card principal (mode-aware). */
  percent: number;
  /** Dia do ciclo decorrido, contando hoje (1-based; 0 = antes do início). */
  elapsedDays: number;
  /** Total de dias do ciclo (28–31). */
  daysInCycle: number;
  /**
   * Base monetária do percentual: renda do ciclo (INCOME) ou orçamento
   * variável (VARIABLE_BUDGET). Opcional; sem base não há diferença em R$.
   */
  baseCents?: number;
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

/** Estado de ritmo embutido no card principal (marcador na barra + veredito). */
export interface CyclePaceStatus {
  /** Posição do marcador do ciclo decorrido (0–100). */
  elapsedPercent: number;
  /** `true` quando o percentual ≤ decorrido (empate é dentro). */
  inside: boolean;
  /** "Dentro do ritmo do ciclo." / "Acima do ritmo do ciclo." */
  label: string;
  /** Consumido − esperado até hoje, em centavos (positivo = acima). */
  deltaCents: number | null;
  /** Texto exato do chip; `null` sem base ou com diferença zero. */
  deltaLabel: string | null;
}

/**
 * Veredito compacto do ritmo, para o card principal. Função pura para que os
 * textos exatos sejam testáveis (o projeto não possui test runner de DOM).
 */
export function cyclePaceStatus(input: CyclePaceInput): CyclePaceStatus {
  const pace = cyclePace(input);
  const baseCandidate = input.baseCents ?? 0;
  const base =
    Number.isFinite(baseCandidate) && baseCandidate > 0 ? baseCandidate : 0;

  let deltaCents: number | null = null;
  let deltaLabel: string | null = null;
  if (base > 0) {
    deltaCents = Math.round((base * (pace.percent - pace.elapsedPercent)) / 100);
    deltaLabel =
      deltaCents === 0
        ? null
        : `${formatCents(Math.abs(deltaCents))} ${
            deltaCents > 0 ? "acima" : "abaixo"
          } do ritmo até hoje`;
  }

  return {
    elapsedPercent: pace.elapsedPercent,
    inside: pace.inside,
    label: pace.inside
      ? "Dentro do ritmo do ciclo."
      : "Acima do ritmo do ciclo.",
    deltaCents,
    deltaLabel,
  };
}
