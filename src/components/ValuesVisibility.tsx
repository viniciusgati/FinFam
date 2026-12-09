"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import {
  toggleHidden,
  valuesVisibilityView,
} from "@/lib/values-visibility";

export interface ValuesVisibilityContextValue {
  hidden: boolean;
}

/**
 * Default seguro para testes de card isolado: sem provider, mostra o texto
 * real (comportamento anterior à privacidade dos valores).
 */
export const ValuesVisibilityContext =
  createContext<ValuesVisibilityContextValue>({
    hidden: false,
  });

/** Estado de visibilidade dos valores em R$ do dashboard. */
export function useValuesVisibility(): ValuesVisibilityContextValue {
  return useContext(ValuesVisibilityContext);
}

function EyeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-icon="eye"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-icon="eye-off"
    >
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.53 13.53 0 0 0 2 11s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

/**
 * Apresentação pura do estado de visibilidade: recebe `hidden`/`onToggle` e
 * renderiza o wrapper, a barra do botão e os filhos. Sem `useState`, para
 * poder ser exercitada por `renderToStaticMarkup` nos dois estados.
 */
export function ValuesVisibilityShell({
  hidden,
  onToggle,
  children,
}: {
  hidden: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const view = valuesVisibilityView(hidden);

  return (
    <div
      data-values-hidden={view.dataValuesHidden}
      className="flex w-full flex-col gap-6"
    >
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={view.pressed}
          aria-label={view.label}
          title={view.label}
          className="rounded-lg border border-border-strong bg-surface px-2 py-1.5 text-foreground-muted transition hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {view.icon === "eye" ? <EyeIcon /> : <EyeOffIcon />}
        </button>
      </div>
      {children}
    </div>
  );
}

/**
 * Provider client da visibilidade dos valores em R$ do dashboard. Abre sempre
 * oculto (`hidden = true`) e sem persistência: recarregar volta a mascarar. O
 * estado fica acima do seletor de mês para sobreviver à troca de ciclo.
 */
export default function ValuesVisibility({
  children,
}: {
  children: ReactNode;
}) {
  const [hidden, setHidden] = useState(true);

  return (
    <ValuesVisibilityContext.Provider value={{ hidden }}>
      <ValuesVisibilityShell
        hidden={hidden}
        onToggle={() => setHidden(toggleHidden)}
      >
        {children}
      </ValuesVisibilityShell>
    </ValuesVisibilityContext.Provider>
  );
}
