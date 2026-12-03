import type { SVGProps } from "react";

export interface BrandMarkProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  /** Tamanho em pixels (default 24). */
  size?: number;
}

/**
 * Marca do FinFam: a **moeda com coração** — um círculo de moeda na cor do
 * acento (`var(--color-primary)`) com um coração grande recortado no centro
 * (família + dinheiro, em duas formas simples e legíveis até 16px). O
 * recorte usa `fill-rule="evenodd"` e deixa o fundo transparecer, então a
 * marca funciona em qualquer tema de acento e nos dois modos. Decorativa:
 * sempre renderizada com `aria-hidden`; o nome "FinFam" fica no texto ao
 * lado (login, topbar e menu).
 */
export default function BrandMark({
  size = 24,
  className = "",
  ...rest
}: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      {/* Moeda (círculo) + coração recortado no centro. */}
      <path
        fillRule="evenodd"
        d="M16 2a14 14 0 1 0 0 28 14 14 0 0 0 0-28ZM16 23.2C11.1 19 7.5 15.3 7.5 11.4 7.5 9 9 7.4 11.2 7.4c1.6 0 2.9.8 4.8 3 1.9-2.2 3.2-3 4.8-3 2.2 0 3.7 1.6 3.7 4 0 3.9-3.6 7.6-8.5 11.8Z"
        fill="var(--color-primary)"
      />
    </svg>
  );
}
