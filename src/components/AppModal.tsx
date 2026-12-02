"use client";

import { useEffect, type ReactNode } from "react";

/** Rótulo do botão de fechar (aria-label). */
const CLOSE_LABEL = "Fechar";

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
 */
export default function AppModal({
  open,
  onClose,
  label,
  children,
}: AppModalProps) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto"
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
}
