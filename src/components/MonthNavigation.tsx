"use client";

import type { ReactNode } from "react";
import { shiftMonthKey } from "@/lib/finance";
import type { MonthNavPhase } from "@/lib/month-navigation";
import { useMonthNavigation } from "./useMonthNavigation";
import { MonthSelectorView } from "./MonthSelector";
import MonthNavStatus from "./MonthNavStatus";

export interface MonthNavigationViewProps {
  monthKey: string;
  isCurrentMonth: boolean;
  phase: MonthNavPhase;
  onRetry: () => void;
  rangeLabel?: string;
  onPrevious: () => void;
  onNext: () => void;
  onSelectMonth: (monthKey: string) => void;
  children: ReactNode;
}

/**
 * Apresentação pura do seletor + conteúdo do dashboard. O conteúdo do mês
 * anterior é **sempre** renderizado: durante a troca aparece apenas o status
 * "Atualizando o mês…" e, no timeout, o alerta com "Tentar novamente".
 */
export function MonthNavigationView({
  monthKey,
  isCurrentMonth,
  phase,
  onRetry,
  rangeLabel,
  onPrevious,
  onNext,
  onSelectMonth,
  children,
}: MonthNavigationViewProps) {
  return (
    <>
      <MonthSelectorView
        monthKey={monthKey}
        isCurrentMonth={isCurrentMonth}
        phase={phase}
        rangeLabel={rangeLabel}
        onPrevious={onPrevious}
        onNext={onNext}
        onSelectMonth={onSelectMonth}
      />
      <MonthNavStatus phase={phase} onRetry={onRetry} />
      {children}
    </>
  );
}

interface MonthNavigationProps {
  monthKey: string;
  isCurrentMonth: boolean;
  basePath?: string;
  rangeLabel?: string;
  queryMonthShift?: number;
  children: ReactNode;
}

export default function MonthNavigation({
  monthKey,
  isCurrentMonth,
  basePath = "/",
  rangeLabel,
  queryMonthShift = 0,
  children,
}: MonthNavigationProps) {
  const { displayMonth, phase, navigate, retry } = useMonthNavigation({
    monthKey,
    basePath,
    queryMonthShift,
  });

  return (
    <MonthNavigationView
      monthKey={displayMonth}
      isCurrentMonth={isCurrentMonth}
      phase={phase}
      onRetry={retry}
      rangeLabel={rangeLabel}
      onPrevious={() => navigate(shiftMonthKey(displayMonth, -1))}
      onNext={() => navigate(shiftMonthKey(displayMonth, 1))}
      onSelectMonth={navigate}
    >
      {children}
    </MonthNavigationView>
  );
}
