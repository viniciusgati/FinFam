import type { ReactNode } from "react";

export type CardVariant = "surface" | "raised" | "flat";

const VARIANTS: Record<CardVariant, string> = {
  surface: "border border-border bg-surface",
  raised: "border border-border bg-surface-raised",
  flat: "bg-transparent",
};

export interface CardProps {
  children: ReactNode;
  /** Variante visual: "surface" (padrão), "raised" (mais contraste), "flat". */
  variant?: CardVariant;
  /** Elemento semântico; default `section` (cards de conteúdo do dashboard). */
  as?: "div" | "section";
  /** `aria-label` quando o card precisa de nome acessível próprio. */
  ariaLabel?: string;
  className?: string;
}

/**
 * Contêiner padrão dos blocos de UI: cantos, borda, elevação e espaçamento
 * consistentes. O padding padrão (`p-5 sm:p-6`) pode ser sobrescrito via
 * `className` (ex.: `p-6` em cards centrados).
 */
export default function Card({
  children,
  variant = "surface",
  as = "section",
  ariaLabel,
  className = "",
}: CardProps) {
  const Tag = as;
  return (
    <Tag
      aria-label={ariaLabel}
      className={`rounded-2xl p-5 shadow-sm sm:p-6 ${VARIANTS[variant]} ${className}`.trim()}
    >
      {children}
    </Tag>
  );
}
