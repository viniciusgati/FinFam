/**
 * Decisão de estado do botão de privacidade dos valores em R$.
 *
 * Puro: sem React, DOM, relógio ou rede. O provider client consome esta view
 * para derivar `data-values-hidden`, `aria-pressed`, rótulo e ícone, e o
 * toggle para calcular o próximo estado.
 */

export type ValuesVisibilityIcon = "eye" | "eye-off";

export interface ValuesVisibilityView {
  hidden: boolean;
  /** Ação comunicada ao usuário (aria-label/title). */
  label: "Mostrar valores" | "Ocultar valores";
  /** Valor de `aria-pressed`: marcado quando os valores estão revelados. */
  pressed: boolean;
  dataValuesHidden: "true" | "false";
  /** "eye" quando oculto (ação mostrar), "eye-off" quando revelado. */
  icon: ValuesVisibilityIcon;
}

/** Próximo estado do toggle; qualquer boolean retorna o seu oposto. */
export function toggleHidden(hidden: boolean): boolean {
  return !hidden;
}

/** Deriva todos os campos de apresentação a partir de `hidden`. */
export function valuesVisibilityView(hidden: boolean): ValuesVisibilityView {
  return {
    hidden,
    label: hidden ? "Mostrar valores" : "Ocultar valores",
    pressed: !hidden,
    dataValuesHidden: hidden ? "true" : "false",
    icon: hidden ? "eye" : "eye-off",
  };
}
