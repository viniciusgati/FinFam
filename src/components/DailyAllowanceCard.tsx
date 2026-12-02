import {
  todaySpendableCents,
  type DailyAllowance,
  type DailyAllowanceCard as DailyAllowanceCardView,
} from "@/lib/cycle";
import { formatCents } from "@/lib/money";
import TermHelpLink from "./TermHelpLink";

export interface DailyAllowanceCardProps {
  card: DailyAllowanceCardView;
  /**
   * Cenário **sem a meta** — habilita os tiles comparativos ("Por dia" base +
   * "Por dia c/ meta", "Hoje" + "Hoje c/ meta"). Ausente quando não há meta.
   */
  withoutGoal?: DailyAllowance;
}

interface DailyTile {
  label: string;
  value: string;
}

/**
 * Tiles do card, no formato dos "cards internos" do card principal: por dia e
 * hoje, sem e com a meta (quando há meta configurada). O tile "Por dia" é a
 * base **sem** a meta; "Por dia c/ meta" é a diária principal do card.
 */
function buildTiles(
  card: DailyAllowanceCardView,
  withoutGoal?: DailyAllowance,
): DailyTile[] {
  if (card.state === "no-data") return [];

  const showToday = card.todayLabel !== "";
  const tiles: DailyTile[] = [];

  if (withoutGoal) {
    tiles.push({ label: "Por dia", value: formatCents(withoutGoal.dailyCents) });
    tiles.push({ label: "Por dia c/ meta", value: card.value });
    if (showToday) {
      tiles.push({
        label: "Hoje",
        value: formatCents(
          todaySpendableCents({
            freeBudgetCents: withoutGoal.freeBudgetCents,
            dailyCents: withoutGoal.dailyCents,
            remainingDays: withoutGoal.remainingDays,
          }),
        ),
      });
      tiles.push({ label: "Hoje c/ meta", value: formatCents(card.todayCents) });
    }
    return tiles;
  }

  tiles.push({ label: "Por dia", value: card.value });
  if (showToday) {
    tiles.push({ label: "Hoje", value: formatCents(card.todayCents) });
  }
  return tiles;
}

/**
 * Card "Pode gastar por dia": diária restante do ciclo no formato do card
 * principal — hero com a diária e tiles internos (por dia/hoje, sem e com a
 * meta). Os textos vêm da função pura `dailyAllowanceCard` (testável sem DOM);
 * aqui só há a apresentação.
 */
export default function DailyAllowanceCard({
  card,
  withoutGoal,
}: DailyAllowanceCardProps) {
  const tiles = buildTiles(card, withoutGoal);

  return (
    <section
      aria-label={card.ariaLabel}
      className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-surface p-6 shadow-sm"
    >
      <header className="space-y-1">
        <h2 className="text-sm font-medium uppercase tracking-widest text-subtle">
          Pode gastar por dia
        </h2>
        <p className="text-xs text-subtle">{card.periodLabel}</p>
      </header>

      <div className="space-y-1">
        <p
          className={`${
            card.state === "no-data"
              ? "text-2xl font-bold text-foreground-muted"
              : "text-4xl font-black tabular-nums text-foreground"
          }`}
        >
          {card.value}
        </p>
        {card.detail && (
          <p className="text-sm text-foreground-muted">{card.detail}</p>
        )}
      </div>

      {tiles.length > 0 && (
        <dl className="grid grid-cols-2 gap-2">
          {tiles.map((tile) => (
            <div
              key={tile.label}
              className="rounded-xl bg-surface-strong px-3 py-2"
            >
              <dt className="text-[11px] font-medium uppercase tracking-wide text-subtle">
                {tile.label}
              </dt>
              <dd className="text-lg font-bold tabular-nums text-foreground">
                {tile.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {card.freeBudgetLabel && (
        <p className="text-sm font-semibold text-foreground">
          {card.freeBudgetLabel}
        </p>
      )}

      <TermHelpLink termId="diaria" className="mt-auto" />
    </section>
  );
}
