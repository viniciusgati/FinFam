import { heatColor } from "@/lib/finance";
import type { MonthPaceCardView } from "@/lib/month-pace";

/**
 * Card "Consumo do mês calendário": o % da renda do mês consumida contra o
 * marcador do mês decorrido (dia 15 de 30 = 50%). Presentacional: recebe a
 * view pronta da função pura `monthPaceCardView` e não calcula nada.
 */
export default function MonthPaceCard({ view }: { view: MonthPaceCardView }) {
  const fillWidth = view.percent === null ? 0 : Math.min(view.percent, 100);
  const fillColor =
    view.percent === null ? undefined : heatColor(view.percent / 100);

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
            backgroundColor: fillColor ?? "transparent",
          }}
        />
        {/* Marcador do mês decorrido: a "linha do ritmo" do mês calendário. */}
        <div
          aria-hidden
          className="absolute top-0 h-full w-0.5 bg-foreground"
          style={{ left: `${view.elapsedPercent}%` }}
        />
      </div>

      <dl className="mt-4 grid gap-2 text-sm text-foreground-muted sm:grid-cols-3">
        <div>
          <dt className="sr-only">Mês decorrido</dt>
          <dd>{view.elapsedLabel}</dd>
        </div>
        <div>
          <dt className="sr-only">Renda do mês</dt>
          <dd>{view.incomeLabel}</dd>
        </div>
        <div>
          <dt className="sr-only">Consumido do mês</dt>
          <dd>{view.consumedLabel}</dd>
        </div>
      </dl>

      {view.paceLabel ? (
        <p
          role="status"
          aria-live="polite"
          className={`mt-4 text-sm font-medium ${
            view.state === "above" ? "text-amber-300" : "text-emerald-300"
          }`}
        >
          {view.paceLabel}
        </p>
      ) : null}
    </section>
  );
}
