import type { ReactElement, SVGProps } from "react";
import type { NavIconName } from "@/lib/navigation";

/**
 * Ícones do menu lateral em SVG inline 24×24 com `stroke="currentColor"`.
 * O projeto não possui nenhuma biblioteca de ícones; estes desenhos próprios
 * seguem o mesmo padrão visual (traço uniforme, pontas arredondadas).
 */
function Icon({
  children,
  ...rest
}: Omit<SVGProps<SVGSVGElement>, "width" | "height" | "viewBox">) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

/**
 * Ícone sólido (preenchido) para o estado ativo da barra inferior. Os
 * detalhes internos (porta, faixa do cartão, linhas do recibo) são
 * "recortados" com `fill-rule="evenodd"`, deixando transparecer a pill atrás
 * do ícone — funciona em qualquer tema de acento.
 */
function FilledIcon({
  children,
  ...rest
}: Omit<SVGProps<SVGSVGElement>, "width" | "height" | "viewBox">) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const NAV_ICONS: Record<NavIconName, ReactElement> = {
  dashboard: (
    <Icon>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M10 21v-6h4v6" />
    </Icon>
  ),
  entradas: (
    <Icon>
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M4 21h16" />
    </Icon>
  ),
  saidas: (
    <Icon>
      <path d="M12 21V9" />
      <path d="m7 14 5-5 5 5" />
      <path d="M4 3h16" />
    </Icon>
  ),
  gastos: (
    <Icon>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z" />
      <path d="M9 8h6" />
      <path d="M9 12h6" />
    </Icon>
  ),
  compras: (
    <Icon>
      <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 8H6" />
      <circle cx="10" cy="20" r="1" />
      <circle cx="18" cy="20" r="1" />
    </Icon>
  ),
  cartoes: (
    <Icon>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </Icon>
  ),
  historico: (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  ),
  configuracoes: (
    <Icon>
      <path d="M4 21v-7" />
      <path d="M4 10V3" />
      <path d="M12 21v-9" />
      <path d="M12 8V3" />
      <path d="M20 21v-5" />
      <path d="M20 12V3" />
      <path d="M1 14h6" />
      <path d="M9 8h6" />
      <path d="M17 16h6" />
    </Icon>
  ),
  ajuda: (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5" />
      <path d="M12 17h.01" />
    </Icon>
  ),
};

/**
 * Versões sólidas (preenchidas) dos ícones da barra inferior, usadas na aba
 * ativa. Os detalhes internos são recortados com `fill-rule="evenodd"` e
 * deixam a pill de fundo transparecer (funciona em qualquer tema de acento).
 */
export const NAV_ICONS_FILLED: Partial<Record<NavIconName, ReactElement>> = {
  dashboard: (
    <FilledIcon>
      <path
        fillRule="evenodd"
        d="M12 3.1 21 9.9v10.7h-6.4v-5.4h-5.2v5.4H3V9.9L12 3.1Zm-2.6 8.3h5.2v9.2H9.4v-9.2Z"
      />
    </FilledIcon>
  ),
  entradas: (
    <FilledIcon>
      <path d="M4 13.5h16V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6.5Z" />
      <path
        d="M12 3v8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m8.4 7.2 3.6 3.6 3.6-3.6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </FilledIcon>
  ),
  gastos: (
    <FilledIcon>
      <path
        fillRule="evenodd"
        d="M6 2.5h12A1.5 1.5 0 0 1 19.5 4v17.9l-2.9-2-2.6 1.8-2.6-1.8-2.9 2V4A1.5 1.5 0 0 1 6 2.5Zm3 4.1h6v1.5H9v-1.5Zm0 3.6h6v1.5H9v-1.5Z"
      />
    </FilledIcon>
  ),
  cartoes: (
    <FilledIcon>
      <path
        fillRule="evenodd"
        d="M2.5 6A2.5 2.5 0 0 1 5 3.5h14A2.5 2.5 0 0 1 21.5 6v12a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 18V6Zm0 2h19v2.2h-19V8Z"
      />
    </FilledIcon>
  ),
};

/** Ícone do botão "Mais" da barra inferior do celular (menu completo). */
export function MenuIcon(
  props: Omit<SVGProps<SVGSVGElement>, "width" | "height" | "viewBox">,
) {
  return (
    <Icon {...props}>
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </Icon>
  );
}

/** Ícone do controle de recolher/expandir o menu (chevron), mesmo padrão. */
export function CollapseIcon(
  props: Omit<SVGProps<SVGSVGElement>, "width" | "height" | "viewBox">,
) {
  return (
    <Icon {...props}>
      <path d="m15 6-6 6 6 6" />
    </Icon>
  );
}
