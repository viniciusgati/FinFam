export type BadgeTone = "neutral" | "ok" | "warn" | "danger" | "info";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-surface-strong/60 text-foreground-muted",
  ok: "bg-status-ok/15 text-status-ok",
  warn: "bg-status-warn/15 text-status-warn",
  danger: "bg-status-danger/15 text-status-danger",
  info: "bg-status-info/15 text-status-info",
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: string;
  className?: string;
}

/**
 * Selo pequeno de estado/rótulo. Os tons usam os tokens semânticos de status
 * do tema (`--color-status-*`), então ok/atenção/crítico ficam iguais em todo
 * o app.
 */
export default function Badge({
  tone = "neutral",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]} ${className}`.trim()}
    >
      {children}
    </span>
  );
}
