"use client";

import { maskCurrencyText } from "@/lib/money";
import { useValuesVisibility } from "./ValuesVisibility";

export interface MoneyTextProps {
  /** Texto já formatado; pode conter um ou mais valores em R$ ou nenhum. */
  text: string;
}

/**
 * Texto monetário do dashboard: aplica `maskCurrencyText` enquanto os valores
 * estão ocultos e mostra o texto real quando revelados. Só recebe a string
 * pronta (os view models puros continuam formatando em R$).
 */
export default function MoneyText({ text }: MoneyTextProps) {
  const { hidden } = useValuesVisibility();
  return <span>{hidden ? maskCurrencyText(text) : text}</span>;
}
