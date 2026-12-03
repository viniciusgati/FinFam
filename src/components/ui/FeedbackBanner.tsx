export type FeedbackTone = "ok" | "error" | "info";

const PANEL_TONES: Record<FeedbackTone, string> = {
  ok: "border-status-ok/30 bg-status-ok/10 text-status-ok",
  error: "border-status-danger/30 bg-status-danger/10 text-status-danger",
  info: "border-status-info/30 bg-status-info/10 text-status-info",
};

const DOT_TONES: Record<FeedbackTone, string> = {
  ok: "bg-status-ok",
  error: "bg-status-danger",
  info: "bg-status-info",
};

export interface FeedbackBannerProps {
  tone: FeedbackTone;
  children: string;
  className?: string;
}

/**
 * Mensagem única de feedback (ok/erro/info) de todo o app, com o par
 * acessível correto: erro usa `role="alert"` com `aria-live="assertive"`
 * (lido imediatamente); os demais `role="status"` com `aria-live="polite"`.
 * O painel usa os tokens semânticos de status do tema (borda e fundo em
 * `border-status-…/30` + `bg-status-…/10`), então a aparência fica idêntica
 * em qualquer tela e nos dois temas.
 */
export default function FeedbackBanner({
  tone,
  children,
  className = "",
}: FeedbackBannerProps) {
  const isError = tone === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${PANEL_TONES[tone]} ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${DOT_TONES[tone]}`}
      />
      <span>{children}</span>
    </p>
  );
}
