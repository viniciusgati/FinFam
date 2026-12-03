import type { SVGProps } from "react";

export interface BrandMarkProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  /** Tamanho em pixels (default 24). */
  size?: number;
}

/**
 * Marca do FinFam: a **moeda da família** — um círculo de moeda na cor do
 * acento (`var(--color-primary)`) com o recorte de pai/mãe + filho no
 * centro. O recorte usa `fill-rule="evenodd"` e deixa o fundo transparecer
 * (a família aparece na cor do que estiver atrás), então a marca funciona
 * em qualquer tema de acento e nos dois modos. Decorativa: sempre
 * renderizada com `aria-hidden`; o nome "FinFam" fica no texto ao lado
 * (login, topbar e menu).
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
      {/* Moeda + recorte da família (pai/mãe + filho). */}
      <path
        fillRule="evenodd"
        d="M16 2a14 14 0 1 0 0 28 14 14 0 0 0 0-28ZM14.15 11.4a2.55 2.55 0 1 1-5.1 0 2.55 2.55 0 0 1 5.1 0ZM7 22.6a4.6 4.6 0 0 1 9.2 0ZM22.55 13.2a1.95 1.95 0 1 1-3.9 0 1.95 1.95 0 0 1 3.9 0ZM17.2 23.4a3.4 3.4 0 0 1 6.8 0Z"
        fill="var(--color-primary)"
      />
    </svg>
  );
}
