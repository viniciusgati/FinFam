"use client";

import { monthLabel, shiftMonthKey } from "@/lib/finance";
import type { MonthNavPhase } from "@/lib/month-navigation";
import { useMonthNavigation } from "./useMonthNavigation";
import MonthNavStatus from "./MonthNavStatus";

interface MonthSelectorProps {
  monthKey: string;
  isCurrentMonth: boolean;
  /** Rota base da navegação; padrão `/historico` (dashboard usa `/`). */
  basePath?: string;
  /**
   * Intervalo da janela exibida (ex.: `15/09 a 14/10`), mostrado abaixo do
   * rótulo do mês para explicitar a moldura do ciclo.
   */
  rangeLabel?: string;
  /**
   * Quantos meses somar à chave de navegação (`?mes`) para obter o mês
   * exibido. No dashboard por ciclo, a chave é o mês de início e o ciclo é
   * exibido pelo mês da **fatura** (início + 1): `?mes=2026-10` aparece como
   * "novembro de 2026".
   */
  queryMonthShift?: number;
}

export interface MonthSelectorViewProps {
  monthKey: string;
  isCurrentMonth: boolean;
  phase: MonthNavPhase;
  rangeLabel?: string;
  onPrevious: () => void;
  onNext: () => void;
  onSelectMonth: (monthKey: string) => void;
}

const buttonClass =
  "rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm font-medium text-foreground-muted transition hover:bg-surface-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface-raised";

/**
 * Apresentação pura do seletor de mês (sem hooks/roteador), para o teste rodar
 * com `renderToStaticMarkup`. Os controles ficam desabilitados apenas em
 * `phase === "pending"` (no `stalled` voltam a responder) e o rótulo mostra
 * sempre o mês **selecionado**.
 */
export function MonthSelectorView({
  monthKey,
  isCurrentMonth,
  phase,
  rangeLabel,
  onPrevious,
  onNext,
  onSelectMonth,
}: MonthSelectorViewProps) {
  const previous = shiftMonthKey(monthKey, -1);
  const next = shiftMonthKey(monthKey, 1);
  const disabled = phase === "pending";

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <button
        type="button"
        disabled={disabled}
        onClick={onPrevious}
        aria-label={`Mês anterior: ${monthLabel(previous)}`}
        className={buttonClass}
      >
        <span aria-hidden="true">←</span> Mês anterior
      </button>

      <div className="min-w-[10rem] text-center">
        <p
          aria-live="polite"
          className="text-lg font-semibold text-foreground"
        >
          {monthLabel(monthKey)}
        </p>
        {rangeLabel && (
          <p className="text-xs font-medium text-subtle">{rangeLabel}</p>
        )}
      </div>

      <input
        id="month-selector"
        name="month"
        type="month"
        value={monthKey}
        disabled={disabled}
        onChange={(event) => onSelectMonth(event.target.value)}
        aria-label="Selecionar mês"
        className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm font-medium text-foreground-muted transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
      />

      <button
        type="button"
        disabled={disabled || isCurrentMonth}
        onClick={onNext}
        aria-label={`Próximo mês: ${monthLabel(next)}`}
        className={buttonClass}
      >
        Próximo mês <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

export default function MonthSelector({
  monthKey,
  isCurrentMonth,
  basePath = "/historico",
  rangeLabel,
  queryMonthShift = 0,
}: MonthSelectorProps) {
  // A navegação continua em `?mes` (chave do banco); o que o usuário vê é o
  // mês exibido, que no dashboard por ciclo é o mês da fatura (chave + 1).
  const { displayMonth, phase, navigate, retry } = useMonthNavigation({
    monthKey,
    basePath,
    queryMonthShift,
  });

  return (
    <>
      <MonthSelectorView
        monthKey={displayMonth}
        isCurrentMonth={isCurrentMonth}
        phase={phase}
        rangeLabel={rangeLabel}
        onPrevious={() => navigate(shiftMonthKey(displayMonth, -1))}
        onNext={() => navigate(shiftMonthKey(displayMonth, 1))}
        onSelectMonth={navigate}
      />
      <MonthNavStatus phase={phase} onRetry={retry} />
    </>
  );
}
