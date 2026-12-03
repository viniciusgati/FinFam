/**
 * Risco por **cartão de crédito**: o ciclo do cartão vai de um **fechamento ao
 * próximo** (a compra no dia do fechamento ainda entra no ciclo que fecha
 * naquele dia — regra (b) de `invoices.ts`), e o "risco" é a **posição de
 * hoje** dentro dele — o % de dias decorridos, desenhado como marcador na
 * barra do card principal, na cor do cartão.
 *
 * Nada aqui acessa banco, rede ou `Date.now()`: `now` e `timeZone` chegam do
 * chamador (ver card-cycle.test.ts). A cor vem do cadastro (`CreditCard.color`,
 * hex `#rrggbb`); sem cor cadastrada, uma cor da paleta fixa é derivada do
 * **nome** do cartão, de forma determinística.
 */

import { resolveTimeZone, zonedDateParts, zonedTimeToUtc } from "./time";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Padrão de cor aceito no cadastro do cartão (hex de 6 dígitos). */
export const CARD_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

/** Paleta fixa de cores de cartão (lowercase) — cadastro e fallback. */
export const CARD_COLORS = [
  "#7c3aed",
  "#2563eb",
  "#0891b2",
  "#16a34a",
  "#ca8a04",
  "#dc2626",
  "#db2777",
  "#475569",
] as const;

/** Paleta com rótulos pt-BR para o formulário em `/cartoes`. */
export const CARD_COLOR_OPTIONS: { value: string; label: string }[] = [
  { value: "#7c3aed", label: "Violeta" },
  { value: "#2563eb", label: "Azul" },
  { value: "#0891b2", label: "Ciano" },
  { value: "#16a34a", label: "Verde" },
  { value: "#ca8a04", label: "Amarelo" },
  { value: "#dc2626", label: "Vermelho" },
  { value: "#db2777", label: "Rosa" },
  { value: "#475569", label: "Ardósia" },
];

/**
 * Hash determinístico do nome do cartão (djb2 em 32 bits) → índice da paleta.
 * Cartões sem cor cadastrada ganham cores estáveis entre recarregamentos.
 */
export function fallbackCardColor(name: string): string {
  let hash = 5381;
  for (let index = 0; index < name.length; index += 1) {
    hash = Math.imul(hash, 33) ^ name.charCodeAt(index);
  }
  return CARD_COLORS[Math.abs(hash) % CARD_COLORS.length];
}

/**
 * Cor efetiva do cartão: a cadastrada (`#rrggbb`, normalizada em minúsculas)
 * ou a derivada do nome. Valor inválido no banco cai no fallback em vez de
 * quebrar a renderização.
 */
export function resolveCardColor(
  color: string | null | undefined,
  name: string,
): string {
  if (color && CARD_COLOR_PATTERN.test(color)) return color.toLowerCase();
  return fallbackCardColor(name);
}

/** Último dia do mês `month` (1-based) no ano `year`. */
function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Dia de fechamento limitado ao tamanho do mês (31 em mês de 30 vira 30). */
function closingDayInMonth(year: number, month: number, closingDay: number) {
  return Math.min(Math.max(Math.trunc(closingDay), 1), lastDayOfMonth(year, month));
}

/** Posição de hoje dentro do ciclo de fechamento de um cartão. */
export interface CardCyclePosition {
  /** Início do ciclo: o dia seguinte ao fechamento anterior. */
  start: Date;
  /** Fechamento que encerra o ciclo (último dia dele). */
  closing: Date;
  /** Dias do ciclo, fechamento a fechamento, inclusive (28–31). */
  daysInCycle: number;
  /** Dia do ciclo decorrido, contando hoje (1-based; fechamento = último). */
  elapsedDays: number;
  /** % do ciclo decorrido (arredondado, 0–100) — a posição do marcador. */
  elapsedPercent: number;
  /** Dias até o fechamento, contando hoje (0 = fecha hoje). */
  daysUntilClosing: number;
}

/**
 * Ciclo de fechamento que contém `now`.
 *
 * A compra no **dia do fechamento** ainda pertence ao ciclo que fecha naquele
 * dia (regra (b) de `invoices.ts`), então hoje cai no ciclo que fecha neste
 * mês quando `hoje ≤ fechamento deste mês`; nos demais dias, no ciclo que
 * fecha no mês seguinte. O início é sempre o dia seguinte ao fechamento
 * anterior. Dias de ciclo são contados por meias-noites no fuso da família,
 * imunes a DST (diferenças de ±1h são absorvidas pelo arredondamento).
 */
export function cardCycle(
  closingDay: number,
  now: Date,
  timeZone: string = resolveTimeZone(),
): CardCyclePosition {
  const { year, month, day } = zonedDateParts(now, timeZone);
  const closingThisMonth = closingDayInMonth(year, month, closingDay);
  const closesThisMonth = day <= closingThisMonth;

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;

  const closing = closesThisMonth
    ? zonedTimeToUtc(year, month, closingThisMonth, timeZone)
    : zonedTimeToUtc(
        nextYear,
        nextMonth,
        closingDayInMonth(nextYear, nextMonth, closingDay),
        timeZone,
      );

  // Início = dia seguinte ao fechamento anterior; o overflow de dia
  // (fechamento 30 + 1) é normalizado por `Date.UTC` para o dia 1 seguinte.
  const prevClosing = closesThisMonth
    ? closingDayInMonth(prevYear, prevMonth, closingDay)
    : closingThisMonth;
  const start = closesThisMonth
    ? zonedTimeToUtc(prevYear, prevMonth, prevClosing + 1, timeZone)
    : zonedTimeToUtc(year, month, prevClosing + 1, timeZone);
  const today = zonedTimeToUtc(year, month, day, timeZone);

  const daysInCycle =
    Math.round((closing.getTime() - start.getTime()) / DAY_MS) + 1;
  const elapsedDays = Math.min(
    Math.max(Math.round((today.getTime() - start.getTime()) / DAY_MS) + 1, 1),
    daysInCycle,
  );

  return {
    start,
    closing,
    daysInCycle,
    elapsedDays,
    elapsedPercent: Math.round((elapsedDays / daysInCycle) * 100),
    daysUntilClosing: daysInCycle - elapsedDays,
  };
}

/** Contador do fechamento: "fecha hoje" / "fecha amanhã" / "fecha em N dias". */
export function closingCountdownLabel(daysUntilClosing: number): string {
  if (daysUntilClosing <= 0) return "fecha hoje";
  if (daysUntilClosing === 1) return "fecha amanhã";
  return `fecha em ${daysUntilClosing} dias`;
}

/** Texto do hover no marcador do ciclo financeiro ("linha do ritmo"). */
export const CYCLE_MARKER_TITLE = "Posição no ciclo atual.";

/** Chip na cor do cartão: nome, posição no ciclo do cartão e fechamento. */
export function cardCycleChipLabel(
  name: string,
  position: CardCyclePosition,
): string {
  return (
    `${name} · ${position.elapsedPercent}% do ciclo do cartão · ` +
    closingCountdownLabel(position.daysUntilClosing)
  );
}

/** Dados de um cartão para montar o marcador de risco. */
export interface CardCycleMarkerInput {
  id: string;
  name: string;
  /** Cor cadastrada (`#rrggbb`) ou `null` (derivada do nome). */
  color: string | null | undefined;
  closingDay: number;
}

/**
 * Risco de um cartão, pronto para a barra do card principal: posição no ciclo
 * de fechamento, cor efetiva e textos exatos (hover do marcador = o nome do
 * cartão; chip = rótulo completo na cor do cartão).
 */
export interface CardCycleMarker {
  id: string;
  name: string;
  color: string;
  /** Texto do hover no marcador da barra: o nome do cartão. */
  title: string;
  /** Posição do marcador (0–100): % de dias decorridos do ciclo do cartão. */
  elapsedPercent: number;
  /** Rótulo do chip na cor do cartão (`cardCycleChipLabel`). */
  chipLabel: string;
}

export function cardCycleMarker(
  card: CardCycleMarkerInput,
  now: Date,
  timeZone: string = resolveTimeZone(),
): CardCycleMarker {
  const position = cardCycle(card.closingDay, now, timeZone);
  return {
    id: card.id,
    name: card.name,
    color: resolveCardColor(card.color, card.name),
    title: card.name,
    elapsedPercent: position.elapsedPercent,
    chipLabel: cardCycleChipLabel(card.name, position),
  };
}
