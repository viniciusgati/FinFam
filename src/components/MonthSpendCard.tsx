import {
  projectionLabel,
  projectionRiskLabel,
  textColorForBackground,
} from "@/lib/finance";
import { CYCLE_MARKER_TITLE, type CardCycleMarker } from "@/lib/card-cycle";
import type { CyclePaceStatus } from "@/lib/cycle-pace";
import { buildMonthSpendStats } from "@/lib/month-spend";
import CountUp from "./CountUp";
import MoneyText from "./MoneyText";
import TermHelpLink from "./TermHelpLink";

/** Estatística exibida no card (view model já formatada em R$). */
export interface MonthSpendCardStat {
  key: string;
  label: string;
  value: string;
  detail: string | null;
}

/**
 * Percentuais cronológicos (mais antigo → mais novo, último = atual) para o
 * sparkline de tendência. Só aparece com ao menos 2 pontos; decorativo
 * (`aria-hidden`) — o feedback comparativo do rodapé carrega o significado.
 */
export interface TrendSparklineProps {
  values: number[];
}

const SPARK_WIDTH = 120;
const SPARK_HEIGHT = 32;

function sparklinePoints(values: number[]): string {
  if (values.length < 2) return "";
  const max = Math.max(100, ...values);
  const step = SPARK_WIDTH / (values.length - 1);
  return values
    .map((value, index) => {
      const x = index * step;
      const y = SPARK_HEIGHT - (Math.min(value, max) / max) * SPARK_HEIGHT;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function sparklineLastY(values: number[]): number {
  const max = Math.max(100, ...values);
  const last = values[values.length - 1] ?? 0;
  return SPARK_HEIGHT - (Math.min(last, max) / max) * SPARK_HEIGHT;
}

function TrendSparkline({ values }: TrendSparklineProps) {
  if (values.length < 2) return null;
  const points = sparklinePoints(values);
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-2 self-center lg:self-start"
    >
      <svg
        viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`}
        className="h-8 w-28 opacity-70"
      >
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={SPARK_WIDTH}
          cy={sparklineLastY(values)}
          r="2.6"
          fill="currentColor"
        />
      </svg>
      <span className="text-[10px] font-semibold uppercase tracking-widest opacity-70">
        Tendência
      </span>
    </div>
  );
}

export interface MonthSpendCardProps {
  backgroundColor: string;
  percent: number;
  invoiceDue: string;
  /** Contador já formatado (ex.: `8 dias para o fim do ciclo`). */
  countdownLabel: string;
  feedback: string;
  projectedPercent?: number;
  projectedRisk?: boolean;
  /** Renda do mês em centavos (mesma base do `%`). */
  incomeCents: number;
  /** Consumo do mês em centavos (fixas + fatura + avulsos). */
  consumedCents: number;
  /** Projeção de fechamento do mês em centavos. */
  projectedCents: number;
  /** Título do hero; default reproduz o modo renda. */
  title?: string;
  /** Estatísticas prontas; default deriva de `buildMonthSpendStats`. */
  stats?: MonthSpendCardStat[];
  /** Texto acessível da barra; default reproduz o modo renda. */
  ariaValueText?: string;
  /** Nota extra no rodapé (ex.: pausa por dia com orçamento zero). */
  statusNote?: string;
  /**
   * Ritmo do ciclo embutido (marcador do ciclo decorrido na barra + veredito).
   * Opcional: ausente em ciclos fechado/futuro (a comparação de ritmo é um
   * instrumento do "agora").
   */
  pace?: CyclePaceStatus;
  /**
   * Risco por cartão (próximo fechamento mapeado no ciclo exibido): um
   * marcador por cartão na barra, na cor dele, na posição em que a fatura
   * fecha dentro da janela, com o hover mostrando o nome; o rótulo completo
   * vira chip na cor do cartão, logo abaixo da barra. Vazio/ausente não
   * renderiza nada — cartão cujo próximo fechamento cai em outro ciclo nem
   * chega como marcador.
   */
  cardCycleMarkers?: CardCycleMarker[];
  /**
   * Tendência dos percentuais (mais antigo → mais novo, último = atual) para
   * o sparkline do herói. Ausente/vazio não renderiza nada.
   */
  trend?: number[];
  className?: string;
}

/**
 * Card principal do dashboard. O `%` fica à esquerda com a barra de progresso
 * (janela do ciclo financeiro) e, à direita, os valores em R$ que explicam o
 * número: renda, consumido, disponível e projeção de fechamento. Os rótulos do
 * dinheiro vêm de `buildMonthSpendStats` (função pura testada em
 * month-spend.test.ts). A orientação do ciclo fica no bloco único
 * `SpendAdviceCard`; aqui não há subtítulo de consumo nem mensagem acionável.
 */
export default function MonthSpendCard({
  backgroundColor,
  percent,
  invoiceDue,
  countdownLabel,
  feedback,
  projectedPercent,
  projectedRisk = false,
  incomeCents,
  consumedCents,
  projectedCents,
  title,
  stats: statsOverride,
  ariaValueText,
  statusNote,
  pace,
  cardCycleMarkers,
  trend,
  className = "",
}: MonthSpendCardProps) {
  const stats =
    statsOverride ??
    buildMonthSpendStats({
      incomeCents,
      consumedCents,
      projectedCents,
      consumedPercent: percent,
    });
  const heading = title ?? "Renda do ciclo consumida";
  const valueText = ariaValueText ?? `${percent}% da renda consumida`;
  const barPercent = Math.min(Math.max(percent, 0), 100);

  return (
    <section
      className={`rounded-2xl p-6 transition-colors duration-700 sm:p-8 ${className}`.trim()}
      style={{
        backgroundColor,
        color: textColorForBackground(backgroundColor),
      }}
    >
      <div className="flex flex-col gap-6 lg:gap-8">
        <header className="flex flex-col items-start gap-1">
          <h1 className="text-xl font-semibold opacity-90 sm:text-2xl">
            {heading}
          </h1>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-10">
          <div className="flex flex-col gap-3 text-center lg:text-left">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 lg:justify-start">
              <p className="text-xs font-medium uppercase tracking-widest opacity-80">
                Ciclo financeiro
              </p>
              <TermHelpLink termId="ciclo" />
            </div>

            <p className="pixel text-5xl font-black tabular-nums sm:text-7xl">
              <CountUp value={percent} />
              <span className="align-top text-2xl sm:text-4xl">%</span>
            </p>

            <TermHelpLink
              termId="percentual-consumido"
              className="self-center lg:self-start"
            />

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={barPercent}
              aria-valuetext={valueText}
              className="relative h-3.5 w-full overflow-hidden rounded-full bg-current/20"
            >
              <div
                className="h-full rounded-full bg-current/70 transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${barPercent}%` }}
              />
              {/* Marcador do ciclo decorrido: a "linha do ritmo" do ciclo.
                  O hover explica o marcador ("Posição no ciclo atual."). */}
              {pace ? (
                <div
                  aria-hidden
                  className="absolute top-0 z-10 h-full w-1 rounded-full bg-white"
                  style={{ left: `${pace.elapsedPercent}%` }}
                  title={CYCLE_MARKER_TITLE}
                />
              ) : null}
              {/* Risco por cartão: um marcador por cartão, na cor dele, na
                  posição do próprio ciclo de fechamento. O nome no hover;
                  o rótulo completo fica no chip abaixo da barra. */}
              {(cardCycleMarkers ?? []).map((marker) => (
                <div
                  key={marker.id}
                  aria-hidden
                  className="absolute top-0 h-full w-1 rounded-full ring-1 ring-white/80"
                  style={{
                    left: `${marker.elapsedPercent}%`,
                    backgroundColor: marker.color,
                  }}
                  title={marker.title}
                />
              ))}
            </div>

            {pace ? (
              <p
                role="status"
                aria-live="polite"
                className="flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-white lg:justify-start"
              >
                <span>{pace.label}</span>
                {pace.deltaLabel !== null ? (
                  <span
                    className={
                      pace.inside
                        ? "rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white"
                        : "rounded-full bg-status-danger px-2.5 py-0.5 text-xs font-semibold text-white dark:text-stone-950"
                    }
                  >
                    <MoneyText text={pace.deltaLabel} />
                  </span>
                ) : null}
              </p>
            ) : null}

            {cardCycleMarkers !== undefined && cardCycleMarkers.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {cardCycleMarkers.map((marker) => (
                  <span
                    key={marker.id}
                    className="rounded-full px-3 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: marker.color,
                      color: textColorForBackground(marker.color),
                    }}
                  >
                    {marker.chipLabel}
                  </span>
                ))}
              </div>
            )}

            {projectedPercent !== undefined && (
              <p className="text-sm font-medium opacity-80">
                {projectionLabel(projectedPercent)}
              </p>
            )}

            {projectedPercent !== undefined && projectedRisk && (
              <p
                role="status"
                aria-live="polite"
                className="text-base font-semibold uppercase tracking-wide"
              >
                {projectionRiskLabel(projectedPercent)}
              </p>
            )}

            {trend !== undefined && <TrendSparkline values={trend} />}
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:gap-3">
            {stats.map((stat) => (
              <div
                key={stat.key}
                className="rounded-xl bg-black/10 px-4 py-3 text-left"
              >
                <dt className="text-xs font-medium uppercase tracking-wide opacity-80">
                  {stat.label}
                </dt>
                <dd className="text-lg font-bold tabular-nums sm:text-xl">
                  <MoneyText text={stat.value} />
                </dd>
                {stat.detail !== null && (
                  <p className="text-xs font-medium opacity-80">
                    <MoneyText text={stat.detail} />
                  </p>
                )}
              </div>
            ))}
          </dl>
        </div>

        <footer className="flex flex-col gap-2 border-t border-current/20 pt-4 text-sm">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium opacity-90">
            <span className="uppercase tracking-wide">
              <MoneyText text={invoiceDue} />
            </span>
            <span>{countdownLabel}</span>
          </p>

          <p role="status" aria-live="polite" className="font-medium opacity-90">
            <MoneyText
              text={statusNote ? `${feedback} ${statusNote}` : feedback}
            />
          </p>
        </footer>
      </div>
    </section>
  );
}
