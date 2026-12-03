export type FeedbackTone = "ok" | "error" | "info";

const TEXT_TONES: Record<FeedbackTone, string> = {
  ok: "text-status-ok",
  error: "text-status-danger",
  info: "text-status-info",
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
 * Mensagem única de feedback (ok/erro/info) com o par acessível correto:
 * erro usa `role="alert"` com `aria-live="assertive"` (lido imediatamente);
 * os demais `role="status"` com `aria-live="polite"`. Os tons vêm dos tokens
 * de status do tema.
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
      className={`flex items-start gap-2 text-sm font-medium ${TEXT_TONES[tone]} ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${DOT_TONES[tone]}`}
      />
      <span>{children}</span>
    </p>
  );
}
