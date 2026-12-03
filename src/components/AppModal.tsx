"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Rótulo do botão de fechar (aria-label). */
const CLOSE_LABEL = "Fechar";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface AppModalProps {
  open: boolean;
  onClose: () => void;
  /** Rótulo acessível do diálogo (o título do formulário). */
  label: string;
  children: ReactNode;
}

/**
 * Diálogo modal (overlay + painel) para os formulários rápidos do dashboard,
 * pensado para uso com dedos: fecha no ✕, no backdrop e no Escape; trava o
 * scroll do fundo enquanto aberto. O conteúdo é o formulário em si — a
 * borda/fundo do formulário é o próprio painel.
 *
 * Renderizado via `createPortal` direto no `<body>`: nenhum ancestral com
 * transform/filter/backdrop (ex.: animações de entrada, sombras, blur)
 * consegue criar um containing block que aprisione o `fixed inset-0` do
 * overlay — o modal sempre cobre a viewport inteira.
 *
 * Gestão de foco: ao abrir, o foco vai para o painel; o Tab fica preso entre
 * os elementos do diálogo (focus trap) e, ao fechar, o foco volta para o
 * elemento que abriu — quem navega por teclado/leitor de tela não perde o
 * contexto na página por trás.
 */
export default function AppModal({
  open,
  onClose,
  label,
  children,
}: AppModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previousOverflow = document.body.style.overflow;
    const previousActive =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    document.body.style.overflow = "hidden";
    // Foco inicial no painel: o próximo Tab entra no formulário.
    panel?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousActive?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const overlay = (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto focus:outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={CLOSE_LABEL}
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-lg text-white transition hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
        >
          ✕
        </button>
        {children}
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
