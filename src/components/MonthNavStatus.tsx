"use client";

import type { MonthNavPhase } from "@/lib/month-navigation";

export interface MonthNavStatusProps {
  phase: MonthNavPhase;
  onRetry: () => void;
}

/**
 * Feedback acessível da troca de mês: `pending` mostra o status "Atualizando o
 * mês…"; `stalled` mostra o alerta com "Tentar novamente". Não renderiza nada
 * quando a navegação está `idle`.
 */
export default function MonthNavStatus({ phase, onRetry }: MonthNavStatusProps) {
  if (phase === "idle") return null;

  if (phase === "pending") {
    return (
      <p
        role="status"
        aria-live="polite"
        className="mt-2 text-center text-sm font-medium text-foreground-muted"
      >
        Atualizando o mês…
      </p>
    );
  }

  return (
    <div
      role="alert"
      className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm font-medium text-foreground-muted"
    >
      <span>A atualização do mês está demorando.</span>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg border border-border-strong bg-surface-raised px-3 py-1 text-sm font-medium text-foreground-muted transition hover:bg-surface-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        Tentar novamente
      </button>
    </div>
  );
}
