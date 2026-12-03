import type { SVGProps } from "react";

export interface BrandMarkProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  /** Tamanho em pixels (default 24). */
  size?: number;
}

/**
 * Monograma do FinFam: ladrilho arredondado com um "F" geométrico. O fundo
 * usa `var(--color-primary)` e o traço `var(--color-primary-contrast)` —
 * acompanha o tema de acento escolhido (e o contraste escuro no tema
 * noturno). Decorativo: sempre renderizado com `aria-hidden`; o nome
 * "FinFam" fica no texto ao lado (login, topbar e menu).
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
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      <rect
        x="1.25"
        y="1.25"
        width="29.5"
        height="29.5"
        rx="9.5"
        fill="var(--color-primary)"
      />
      <path
        d="M12.5 10v12"
        stroke="var(--color-primary-contrast)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M12.5 10h8.2"
        stroke="var(--color-primary-contrast)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M12.5 16h6.2"
        stroke="var(--color-primary-contrast)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
