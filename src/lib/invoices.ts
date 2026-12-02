/**
 * Regras puras de competência de fatura de cartão de crédito.
 *
 * Nenhuma função aqui acessa banco de dados ou rede — apenas aritmética
 * inteira de ano/mês (nunca depende do tamanho do mês), o que as torna
 * facilmente testáveis (ver invoices.test.ts) e seguras na virada de ano.
 *
 * Suposições documentadas (ver docs/SPEC.md §3.4):
 * - (a) Cada linha de compra representa a compra completa: `amountCents` é o
 *   total e `installmentsTotal` o número de parcelas.
 * - (b) Fechamento inclusivo: `dia(purchaseDate) <= closingDay` → ciclo no mês
 *   da compra; `> closingDay` → ciclo no mês seguinte.
 * - (c) Competência/vencimento: avança 1 mês quando `dueDay <= closingDay`;
 *   senão mantém o mês do ciclo.
 * - (d) Parcelas: parcela 1 no ciclo da compra; parcela `k` no ciclo `(k-1)`
 *   meses depois; a competência de cada parcela segue (c).
 * - (e) Rateio: parcela = `floor(amountCents / installmentsTotal)`; o resto
 *   (`%`) soma-se à 1ª parcela, garantindo soma exata = `amountCents`.
 */

import { monthKey, shiftMonthKey } from "./finance";
import { formatCents } from "./money";
import type { CycleWindow } from "./cycle";
import { resolveTimeZone, zonedDateParts, zonedTimeToUtc } from "./time";

/**
 * Limite superior de parcelas de uma compra no cartão. Também define a janela
 * conservadora de leitura: uma compra só pode competir em um mês se tiver sido
 * feita, no máximo, `MAX_INSTALLMENTS_TOTAL + 1` meses antes dele.
 */
export const MAX_INSTALLMENTS_TOTAL = 120;

/**
 * Primeiro mês (YYYY-MM) que ainda pode contribuir com parcelas para
 * `targetMonthKey`: `maxInstallments + 1` meses antes do mês alvo.
 */
export function cardPurchaseLookbackMonthKey(
  targetMonthKey: string,
  maxInstallments = MAX_INSTALLMENTS_TOTAL,
): string {
  return shiftMonthKey(targetMonthKey, -(maxInstallments + 1));
}

/**
 * Primeiro instante do mês de lookback de `targetMonthKey` no fuso da família:
 * limite inferior seguro para consultas de `cardPurchase` cujas parcelas podem
 * cair na janela alvo. Centraliza a conversão mês → instante UTC.
 */
export function cardPurchaseLookbackStart(
  targetMonthKey: string,
  timeZone: string = resolveTimeZone(),
): Date {
  const [year, month] = cardPurchaseLookbackMonthKey(targetMonthKey)
    .split("-")
    .map(Number);
  return zonedTimeToUtc(year, month, 1, timeZone);
}

/**
 * Primeiro instante do mês seguinte a `targetMonthKey` no fuso da família:
 * teto exclusivo seguro para leituras de competência, já que `dueOffset >= 0`
 * garante que uma compra de mês posterior nunca compita no mês alvo.
 */
export function cardPurchaseWindowEnd(
  targetMonthKey: string,
  timeZone: string = resolveTimeZone(),
): Date {
  const [year, month] = shiftMonthKey(targetMonthKey, 1).split("-").map(Number);
  return zonedTimeToUtc(year, month, 1, timeZone);
}

export interface PurchaseInvoice {
  /** Mês do ciclo de fechamento em que a compra entrou (YYYY-MM). */
  cycleMonthKey: string;
  /** Mês de vencimento/competência da fatura (YYYY-MM). */
  dueMonthKey: string;
}

export interface InstallmentPlanInput {
  purchaseDate: Date;
  amountCents: number;
  installmentsTotal: number;
}

export interface CardPurchaseForMonth extends InstallmentPlanInput {
  card: { closingDay: number; dueDay: number };
}

export interface Installment {
  installmentNumber: number;
  /** Mês de competência da parcela (YYYY-MM). */
  monthKey: string;
  amountCents: number;
}

/** Total de meses desde o ano 0, permitindo comparar/somar meses sem Date. */
function totalMonths(year: number, monthIndex: number): number {
  return year * 12 + monthIndex;
}

function monthKeyFromTotal(total: number): string {
  const year = Math.floor(total / 12);
  const monthIndex = total - year * 12;
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

/** Mês do ciclo de fechamento (b) expresso em meses totais. */
function cycleTotal(purchaseDate: Date, closingDay: number): number {
  const offset = purchaseDate.getDate() <= closingDay ? 0 : 1;
  return totalMonths(purchaseDate.getFullYear(), purchaseDate.getMonth()) + offset;
}

/** Deslocamento de vencimento da regra (c). */
export function dueOffset(closingDay: number, dueDay: number): number {
  return dueDay <= closingDay ? 1 : 0;
}

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/**
 * Calcula o ciclo de fechamento (b) e o mês de competência/vencimento (c) de
 * uma compra. Ex.: compra 10/03/2026, fechamento 20, vencimento 5 →
 * `{ cycleMonthKey: "2026-03", dueMonthKey: "2026-04" }`.
 */
export function purchaseInvoice(
  purchaseDate: Date,
  closingDay: number,
  dueDay: number,
): PurchaseInvoice {
  const cycle = cycleTotal(purchaseDate, closingDay);
  return {
    cycleMonthKey: monthKeyFromTotal(cycle),
    dueMonthKey: monthKeyFromTotal(cycle + dueOffset(closingDay, dueDay)),
  };
}

/**
 * Rateia uma compra em parcelas, alocando cada uma à sua fatura (d) com a
 * competência de (c) e o rateio exato de (e).
 */
export function allocateInstallments(
  purchase: InstallmentPlanInput,
  closingDay: number,
  dueDay: number,
): Installment[] {
  const total = Math.max(purchase.installmentsTotal, 1);
  const baseAmount = Math.floor(purchase.amountCents / total);
  const remainder = purchase.amountCents - baseAmount * total;
  const firstCycle = cycleTotal(purchase.purchaseDate, closingDay);
  const offset = dueOffset(closingDay, dueDay);

  return Array.from({ length: total }, (_, index) => ({
    installmentNumber: index + 1,
    monthKey: monthKeyFromTotal(firstCycle + index + offset),
    amountCents: index === 0 ? baseAmount + remainder : baseAmount,
  }));
}

/**
 * Soma as parcelas cuja competência coincide com `monthKey`. Mês sem parcelas
 * retorna `0`; cada parcela entra em exatamente um mês.
 */
export function sumCardExpensesForMonth(
  purchases: CardPurchaseForMonth[],
  monthKey: string,
): number {
  return purchases.reduce((total, purchase) => {
    const installments = allocateInstallments(
      purchase,
      purchase.card.closingDay,
      purchase.card.dueDay,
    );
    return (
      total +
      installments
        .filter((installment) => installment.monthKey === monthKey)
        .reduce((sum, installment) => sum + installment.amountCents, 0)
    );
  }, 0);
}

/**
 * Instante de vencimento de uma parcela: dia `dueDay` do mês de competência
 * (`monthKey`), limitado ao tamanho do mês (vencimento 31 em mês de 30 cai no
 * dia 30) e resolvido no fuso da família.
 */
export function installmentDueDate(
  monthKey: string,
  dueDay: number,
  timeZone: string = resolveTimeZone(),
): Date {
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(Math.max(Math.trunc(dueDay), 1), lastDay);
  return zonedTimeToUtc(year, month, day, timeZone);
}

/** Janela de orçamento (início inclusivo, fim exclusivo) — a do ciclo. */
export interface BudgetWindow {
  start: Date;
  end: Date;
}

/**
 * Soma `months` a uma data preservando o dia do mês no fuso da família,
 * limitado ao tamanho do mês de destino (31/01 + 1 mês = 28/02). Usado para
 * projetar a parcela k de uma compra no ciclo `k−1` meses depois da compra.
 */
export function shiftDateMonthsClamped(
  date: Date,
  months: number,
  timeZone: string = resolveTimeZone(),
): Date {
  const { year, month, day } = zonedDateParts(date, timeZone);
  const total = year * 12 + (month - 1) + months;
  const shiftedYear = Math.floor(total / 12);
  const shiftedMonth = total - shiftedYear * 12 + 1;
  const lastDay = new Date(Date.UTC(shiftedYear, shiftedMonth, 0)).getUTCDate();
  return zonedTimeToUtc(
    shiftedYear,
    shiftedMonth,
    Math.min(day, lastDay),
    timeZone,
  );
}

/** Parcela de uma compra com a data efetiva dentro da janela do ciclo. */
export interface PurchaseWindowInstallment {
  installmentNumber: number;
  amountCents: number;
  /** Data efetiva da parcela: compra + (k−1) meses, limitada ao mês. */
  date: Date;
}

/**
 * Parcelas de uma compra que caem na janela **pela data** (modelo de
 * competência usado pelo dashboard): a parcela `k` pertence ao ciclo da data da
 * compra + `k−1` meses — a 1ª parcela no ciclo da compra e cada seguinte um
 * ciclo depois. Compras fora da janela não entram, mesmo que a fatura delas
 * seja paga dentro dela.
 */
export function purchaseInstallmentsInWindow(
  purchase: CardPurchaseForMonth,
  window: BudgetWindow,
  timeZone: string = resolveTimeZone(),
): PurchaseWindowInstallment[] {
  return allocateInstallments(
    purchase,
    purchase.card.closingDay,
    purchase.card.dueDay,
  ).flatMap((installment) => {
    const date = shiftDateMonthsClamped(
      purchase.purchaseDate,
      installment.installmentNumber - 1,
      timeZone,
    );
    if (
      date.getTime() < window.start.getTime() ||
      date.getTime() >= window.end.getTime()
    ) {
      return [];
    }
    return [
      {
        installmentNumber: installment.installmentNumber,
        amountCents: installment.amountCents,
        date,
      },
    ];
  });
}

/**
 * Soma as parcelas que caem na janela **pela data** (compras do ciclo), usada
 * pelo dashboard no modelo de competência. Diferente de
 * `sumCardExpensesForWindow` (vencimento), a fatura paga dentro da janela por
 * compras anteriores não entra. Cada parcela entra em exatamente uma janela.
 */
export function sumCardExpensesByPurchaseWindow(
  purchases: CardPurchaseForMonth[],
  window: BudgetWindow,
  timeZone: string = resolveTimeZone(),
): number {
  return purchases.reduce(
    (total, purchase) =>
      total +
      purchaseInstallmentsInWindow(purchase, window, timeZone).reduce(
        (sum, installment) => sum + installment.amountCents,
        0,
      ),
    0,
  );
}

/**
 * Soma as parcelas cujo **vencimento** cai em `[start, end)`. É a leitura de
 * **caixa** das faturas (o que será pago na janela), usada na linha informativa
 * do card principal — não no consumo do ciclo.
 */
export function sumCardExpensesForWindow(
  purchases: CardPurchaseForMonth[],
  window: BudgetWindow,
  timeZone: string = resolveTimeZone(),
): number {
  return purchases.reduce((total, purchase) => {
    const installments = allocateInstallments(
      purchase,
      purchase.card.closingDay,
      purchase.card.dueDay,
    );
    return (
      total +
      installments
        .filter((installment) => {
          const due = installmentDueDate(installment.monthKey, purchase.card.dueDay, timeZone);
          return due.getTime() >= window.start.getTime() && due.getTime() < window.end.getTime();
        })
        .reduce((sum, installment) => sum + installment.amountCents, 0)
    );
  }, 0);
}

/** Parcela do mês no formato do gráfico de consumo diário. */
export interface SeriesInvoiceLine {
  amountCents: number;
  /** Dia do mês em que a fatura vence (obrigação). */
  dueDay: number;
  /** Dia da compra quando ela é do próprio mês; `null` para compras anteriores. */
  purchaseDay: number | null;
}

/**
 * Parcelas com competência no mês, com o dia de vencimento e o dia da compra
 * (consumo real do mês) quando a compra é do próprio mês. Compartilhada entre o
 * dashboard ao vivo e a captura do snapshot, para as duas rotas distribuírem os
 * gastos no mesmo dia.
 */
export function invoiceLinesForSeries(
  purchases: CardPurchaseForMonth[],
  targetMonthKey: string,
  timeZone: string = resolveTimeZone(),
): SeriesInvoiceLine[] {
  return purchases.flatMap((purchase) =>
    allocateInstallments(
      purchase,
      purchase.card.closingDay,
      purchase.card.dueDay,
    )
      .filter((installment) => installment.monthKey === targetMonthKey)
      .map((installment) => ({
        amountCents: installment.amountCents,
        dueDay: purchase.card.dueDay,
        purchaseDay:
          monthKey(purchase.purchaseDate) === targetMonthKey
            ? zonedDateParts(purchase.purchaseDate, timeZone).day
            : null,
      })),
  );
}

/** Compra persistida, com os dados do cartão necessários à competência. */
export interface CardPurchaseRecord extends InstallmentPlanInput {
  id: string;
  description: string;
  category?: string | null;
  card: { id: string; name: string; closingDay: number; dueDay: number };
}

/** Uma parcela de uma compra que cai no mês de referência da fatura. */
export interface InvoiceLine {
  purchaseId: string;
  description: string;
  category: string | null;
  cardId: string;
  cardName: string;
  installmentNumber: number;
  installmentsTotal: number;
  amountCents: number;
}

export interface InvoiceMonth {
  monthKey: string;
  lines: InvoiceLine[];
  totalCents: number;
}

/**
 * Monta a fatura de um mês: uma linha por parcela cuja competência coincide com
 * `monthKey`, com os metadados da compra, e o total do mês. Compra à vista tem
 * uma única linha; parcela `k/N` é identificada por `installmentNumber`.
 *
 * Ordena por cartão, descrição, compra e número da parcela para uma leitura
 * estável entre cargas.
 */
export function invoiceLinesForMonth(
  purchases: CardPurchaseRecord[],
  monthKey: string,
): InvoiceMonth {
  const lines = purchases
    .flatMap((purchase) =>
      allocateInstallments(
        purchase,
        purchase.card.closingDay,
        purchase.card.dueDay,
      )
        .filter((installment) => installment.monthKey === monthKey)
        .map((installment) => ({
          purchaseId: purchase.id,
          description: purchase.description,
          category: purchase.category ?? null,
          cardId: purchase.card.id,
          cardName: purchase.card.name,
          installmentNumber: installment.installmentNumber,
          installmentsTotal: purchase.installmentsTotal,
          amountCents: installment.amountCents,
        })),
    )
    .sort(
      (a, b) =>
        a.cardName.localeCompare(b.cardName, "pt-BR") ||
        a.description.localeCompare(b.description, "pt-BR") ||
        a.purchaseId.localeCompare(b.purchaseId) ||
        a.installmentNumber - b.installmentNumber,
    );

  return {
    monthKey,
    lines,
    totalCents: lines.reduce((total, line) => total + line.amountCents, 0),
  };
}

/**
 * Fatura de um único cartão: as linhas de `invoiceLinesForMonth` recortadas
 * por `cardId`, com o total daquele cartão. É o extrato exibido pela tela
 * `/cartoes`, que mostra um cartão por vez.
 */
export function invoiceForCard(
  purchases: CardPurchaseRecord[],
  cardId: string,
  monthKey: string,
): InvoiceMonth {
  return invoiceLinesForMonth(
    purchases.filter((purchase) => purchase.card.id === cardId),
    monthKey,
  );
}

/**
 * Resolve o mês de referência a partir do parâmetro `?mes=YYYY-MM`.
 *
 * - Ausente ou inválido → `now`.
 * - **Mês corrente** → `now`: voltar ao mês atual pelo seletor (`?mes` do mês
 *   corrente) precisa do dia real para ritmo, projeção e contador do ciclo —
 *   ancorar no dia 1 explodia a projeção e dobrava o ciclo com início no meio
 *   do mês.
 * - **Mês fechado** → último dia do mês: o mês inteiro decorreu, então ritmo,
 *   projeção e nível refletem o fechamento, não o primeiro dia.
 * - **Mês futuro** → primeiro dia (a página exibe o aviso de mês futuro).
 */
export function resolveReferenceDate(
  mes: string | undefined,
  now: Date = new Date(),
): Date {
  if (!mes || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return now;

  const timeZone = resolveTimeZone();
  const { year: nowYear, month: nowMonth } = zonedDateParts(now, timeZone);
  const currentMonth = `${nowYear}-${String(nowMonth).padStart(2, "0")}`;
  const [year, month] = mes.split("-").map(Number);

  if (mes === currentMonth) return now;
  if (mes < currentMonth) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return zonedTimeToUtc(year, month, lastDay, timeZone);
  }
  return zonedTimeToUtc(year, month, 1, timeZone);
}

/** Rótulo textual da competência exibida no dashboard. */
export function invoiceDueLabel(referenceDate: Date): string {
  const { year, month } = zonedDateParts(referenceDate, resolveTimeZone());
  return `Fatura com vencimento em ${MONTH_NAMES[month - 1]}/${year}`;
}

/**
 * Rótulo das faturas do **ciclo**: a janela pode conter vencimentos de dois
 * meses civis, então o rótulo cita o intervalo exato. Ex.:
 * `Faturas com vencimento no ciclo (15/10 a 14/11/2026)`.
 */
export function invoiceDueLabelForWindow(
  window: Pick<CycleWindow, "start" | "end">,
  timeZone: string = resolveTimeZone(),
): string {
  const start = zonedDateParts(window.start, timeZone);
  const end = zonedDateParts(window.end, timeZone);
  const dd = (value: number) => String(value).padStart(2, "0");
  return `Faturas com vencimento no ciclo (${dd(start.day)}/${dd(
    start.month,
  )} a ${dd(end.day)}/${dd(end.month)}/${end.year})`;
}

/**
 * Linha informativa do card principal: faturas que **vencem na janela** do
 * ciclo (leitura de caixa — compras de ciclos anteriores). Retorna `null`
 * quando não há nada a pagar.
 */
export function cycleInvoicePaymentLabel(cents: number): string | null {
  if (cents <= 0) return null;
  return `Faturas a pagar no ciclo: ${formatCents(cents)}`;
}

/**
 * Limite disponível do cartão no mês da fatura exibida: limite menos o total
 * das parcelas que caem naquela competência. Sem limite cadastrado não há
 * valor a exibir (`null`).
 */
export function availableCardLimitCents(
  limitCents: number | null,
  invoiceCents: number,
): number | null {
  if (limitCents === null) return null;
  return limitCents - invoiceCents;
}
