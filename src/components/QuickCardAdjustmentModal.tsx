"use client";

import { useState } from "react";
import AppModal from "./AppModal";
import QuickCardAdjustmentCard, {
  type QuickCardAdjustmentCardProps,
} from "./QuickCardAdjustmentCard";

type QuickCardAdjustmentModalProps = QuickCardAdjustmentCardProps & {
  /** Rótulo do botão de gatilho (default: "Ajustar fatura"). */
  triggerLabel?: string;
};

const TRIGGER_CLASSES =
  "flex w-full items-center justify-center gap-2 rounded-2xl border border-border-strong bg-surface px-6 py-4 text-lg font-semibold text-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-raised hover:shadow-md active:translate-y-0 active:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Botão + modal do **ajuste rápido do cartão** (uso com dedos): abre o
 * formulário de total da fatura (com a observação obrigatória na devolução) e
 * fecha quando o ajuste é criado.
 */
export default function QuickCardAdjustmentModal({
  triggerLabel = "Ajustar fatura",
  ...formProps
}: QuickCardAdjustmentModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={TRIGGER_CLASSES}
      >
        {triggerLabel}
      </button>

      <AppModal
        open={open}
        onClose={() => setOpen(false)}
        label="Ajuste rápido do cartão"
      >
        <QuickCardAdjustmentCard
          {...formProps}
          onSaved={() => setOpen(false)}
        />
      </AppModal>
    </>
  );
}
