import { heatColor } from "@/lib/finance";
import type { CyclePaceCardView } from "@/lib/cycle-pace";

/**
 * Card "Ritmo do ciclo": o % consumido do card principal (mode-aware) contra
 * o marcador do ciclo decorrido (dia 18 de 30 = 60%). Presentacional: recebe
 * a view pronta da função pura `cyclePaceCardView` e não calcula nada.
 */
export default function CyclePaceCard({ view }: { view: CyclePaceCardView }) {
  const fillWidth = Math.min(view.percent, 100);

  return (
    <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-foreground">{view.title}</h2>

      <p className="mt-3 text-3xl font-bold tabular-nums text-foreground">
        {view.percentLabel}
      </p>

      <div
        role="img"
        aria-label={view.ariaLabel}
        className="relative mt-4 h-3 w-full overflow-hidden rounded-full bg-surface-strong"
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${fillWidth}%`,
            backgroundColor: heatColor(view.percent / 100),
          }}
        />
        {/* Marcador do ciclo decorrido: a "linha do ritmo" do ciclo. */}
        <div
          aria-hidden
          className="absolute top-0 h-full w-0.5 bg-foreground"
          style={{ left: `${view.elapsedPercent}%` }}
        />
      </div>

      <p className="mt-4 text-sm text-foreground-muted">{view.elapsedLabel}</p>

      <p
        role="status"
        aria-live="polite"
        className={`mt-2 text-sm font-medium ${
          view.state === "above" ? "text-amber-300" : "text-emerald-300"
        }`}
      >
        {view.paceLabel}
      </p>
    </section>
  );
}
