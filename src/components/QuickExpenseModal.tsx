"use client";

import { useState } from "react";
import AppModal from "./AppModal";
import QuickExpenseCard, {
  type QuickExpenseCardProps,
} from "./QuickExpenseCard";

type QuickExpenseModalProps = QuickExpenseCardProps & {
  /** Rótulo do botão de gatilho (default: "Lançar"). */
  triggerLabel?: string;
};

const TRIGGER_CLASSES =
  "flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 text-lg font-semibold text-primary-contrast shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-lg active:translate-y-0 active:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Botão + modal do **lançamento rápido** (uso com dedos): abre o formulário,
 * salva e fecha — o dashboard se atualiza por trás (`router.refresh()`).
 * Aceita os mesmos dados do card: no próximo ciclo, modo `cardOnly`.
 */
export default function QuickExpenseModal({
  triggerLabel = "Lançar",
  ...formProps
}: QuickExpenseModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={TRIGGER_CLASSES}
      >
        ＋ {triggerLabel}
      </button>

      <AppModal
        open={open}
        onClose={() => setOpen(false)}
        label="Lançamento rápido"
      >
        <QuickExpenseCard
          {...formProps}
          onSaved={() => setOpen(false)}
        />
      </AppModal>
    </>
  );
}
