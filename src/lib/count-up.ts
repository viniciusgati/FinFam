/**
 * Progresso da animação de contagem (`CountUp`), com easing de saída cúbica
 * (rápido no início, desacelera no fim). Puro: entrada em ms, saída em [0, 1]
 * — sem relógio, DOM ou estado. Testado em `count-up.test.ts`.
 */
export function countUpProgress(elapsedMs: number, durationMs: number): number {
  if (durationMs <= 0) return 1;
  if (elapsedMs <= 0) return 0;
  if (elapsedMs >= durationMs) return 1;
  const t = elapsedMs / durationMs;
  return 1 - Math.pow(1 - t, 3);
}
