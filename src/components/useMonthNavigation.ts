"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { shiftMonthKey } from "@/lib/finance";
import {
  MONTH_NAV_TIMEOUT_MS,
  monthNavPhase,
  monthNavRequest,
  type MonthNavPhase,
} from "@/lib/month-navigation";

export interface UseMonthNavigationInput {
  /** Prop do servidor (mês confirmado, chave do banco). */
  monthKey: string;
  /** Rota base: `/` no dashboard, `/historico` no histórico. */
  basePath: string;
  /** Deslocamento do mês exibido em relação à chave (0 ou 1). */
  queryMonthShift?: number;
}

export interface UseMonthNavigation {
  /** Mês exibido (monthKey + queryMonthShift). */
  displayMonth: string;
  phase: MonthNavPhase;
  /** Ignora alvos duplicados; faz um único router.push. */
  navigate: (targetDisplay: string) => void;
  /** Refaz o push do mês em voo (usado no estado stalled). */
  retry: () => void;
}

/**
 * Estado próprio da navegação de mês. Não usa `useTransition`: o `isPending`
 * de uma transition aninhada a um `router.push` pode ficar preso quando o Next
 * deduplica a navegação (vercel/next.js#86055). A fase é derivada do mês
 * pedido e do mês confirmado pelo servidor, com watchdog de 10 s.
 */
export function useMonthNavigation({
  monthKey,
  basePath,
  queryMonthShift = 0,
}: UseMonthNavigationInput): UseMonthNavigation {
  const router = useRouter();
  const [pendingMonth, setPendingMonth] = useState<string | null>(null);
  const [stalled, setStalled] = useState(false);
  const pendingRef = useRef<string | null>(null);

  const displayMonth = shiftMonthKey(monthKey, queryMonthShift);

  function navigate(targetDisplay: string) {
    const query = monthNavRequest({
      displayMonth: targetDisplay,
      queryMonthShift,
      committedMonth: monthKey,
      pendingMonth: pendingRef.current,
    });
    if (query === null) return;
    pendingRef.current = query;
    setPendingMonth(query);
    setStalled(false);
    router.push(`${basePath}?mes=${query}`);
  }

  function retry() {
    const query = pendingRef.current;
    if (query === null) return;
    setStalled(false);
    router.push(`${basePath}?mes=${query}`);
  }

  useEffect(() => {
    if (pendingMonth !== null && pendingMonth === monthKey) {
      pendingRef.current = null;
      setPendingMonth(null);
      setStalled(false);
    }
  }, [monthKey, pendingMonth]);

  useEffect(() => {
    if (pendingMonth === null || stalled) return;
    const timer = setTimeout(() => setStalled(true), MONTH_NAV_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [pendingMonth, stalled]);

  const phase = monthNavPhase({
    pendingMonth,
    committedMonth: monthKey,
    stalled,
  });

  return { displayMonth, phase, navigate, retry };
}
