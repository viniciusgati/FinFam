import Link from "next/link";
import type { ReactNode } from "react";
import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from "./Button";

export interface LinkButtonProps {
  /** Destino da âncora (Next Link). */
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Texto visível do CTA. */
  children: ReactNode;
  className?: string;
  /** Sempre `false` em rotas dinâmicas do dashboard para não pré-carregar à toa. */
  prefetch?: boolean;
}

/**
 * CTA em formato de **link** (âncora) com a mesma aparência do `Button` —
 * primary/secondary/ghost/danger e os mesmos tamanhos. Substitui âncoras com
 * classes soltas (`bg-emerald-600 px-4 …` repetidas) para o CTA ficar
 * idêntico em todas as telas: mesmo raio, mesma tipografia, mesmo foco.
 */
export default function LinkButton({
  href,
  variant = "primary",
  size = "md",
  children,
  className = "",
  prefetch,
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={buttonClasses(variant, size, className)}
    >
      {children}
    </Link>
  );
}
