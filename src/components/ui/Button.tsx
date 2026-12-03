import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-contrast hover:bg-primary-hover active:bg-primary-active",
  secondary:
    "border border-border-strong bg-surface text-foreground-muted hover:bg-surface-raised hover:text-foreground",
  ghost: "text-foreground-muted hover:bg-surface-raised hover:text-foreground",
  // Ação destrutiva com os tokens de status do tema: no escuro o fundo claro
  // (#f87171) pede texto escuro para manter o contraste.
  danger:
    "bg-status-danger text-white hover:opacity-90 dark:text-stone-950",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-3 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/** Monta a classe do botão; compartilhada com o `LinkButton` (âncora CTA). */
export function buttonClasses(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "md",
  className = "",
): string {
  return `inline-flex items-center justify-center gap-2 rounded-lg font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`.trim();
}

/**
 * Botão padrão do app (primary/secondary/ghost/danger). `type` é sempre
 * informado: o default é `"button"` para não submitar formulários por engano.
 */
export default function Button({
  variant = "secondary",
  size = "md",
  type = "button",
  className = "",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
      {...rest}
    />
  );
}
