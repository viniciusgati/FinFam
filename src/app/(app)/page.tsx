import Link from "next/link";
import {
  loadCycleDashboardData,
  loadOpenCycleExpenses,
  loadSavingsGoalHistory,
  resolveCycleReference,
} from "@/lib/dashboard";
import type { OpenExpensesSummary } from "@/lib/open-expenses";
import {
  cycleEndCountdownLabel,
  cycleLengthDays,
  cycleRangeLabel,
  cycleStartCountdownLabel,
  dailyAllowanceScenarios,
  daysUntilCycleStart,
  remainingCycleDays,
  usualDailySpendCents,
  type CycleWindow,
  type DailyAllowance,
} from "@/lib/cycle";
import { defaultSettings, getSettings } from "@/lib/settings";
import {
  savingsGoalHistory,
  savingsGoalProgress,
  savingsGoalSavedCents,
  type SavingsGoalHistory,
} from "@/lib/savings-goal";
import {
  computeFinanceStatus,
  dashboardView,
  emptyStateCopy,
  levelColor,
  monthKey,
  monthLabel,
  type DashboardView,
  type FinanceLevel,
} from "@/lib/finance";
import {
  buildConsumptionModeView,
  resolveConsumptionMode,
  type ConsumptionMode,
  type ConsumptionModeView,
} from "@/lib/consumption-mode";
import { buildMonthSpendStats } from "@/lib/month-spend";
import type { MonthSpendCardStat } from "@/components/MonthSpendCard";
import { formatCents } from "@/lib/money";
import { cycleInvoicePaymentLabel } from "@/lib/invoices";
import { invoiceMonthKeyForCycle } from "@/lib/card-adjustment";
import { cyclePaceStatus, type CyclePaceStatus } from "@/lib/cycle-pace";
import {
  loadCardAdjustmentData,
  type CardAdjustmentData,
} from "@/lib/card-adjustment-data";
import { loadCategorySuggestions } from "@/lib/category-suggestions";
import {
  buildDashboardLayout,
  type DashboardBlock,
} from "@/lib/dashboard-layout";
import type { DailySeries } from "@/lib/dashboard-series";
import CyclePreviewNotice from "@/components/CyclePreviewNotice";
import ConsumptionModeToggle from "@/components/ConsumptionModeToggle";
import DashboardZones from "@/components/DashboardZones";
import {
  buildMonthReviewData,
  localMonthReview,
  monthReviewSnapshotFrom,
} from "@/lib/ai/month-review";
import { buildSpendAdvice, type SpendAdvice } from "@/lib/spend-advice";
import { loadPeriodAnalysis } from "@/lib/period-analysis-data";
import { periodAnalysisView } from "@/lib/period-analysis-view";
import type { PeriodAnalysis } from "@/lib/period-analysis";
import RetryButton from "@/components/RetryButton";
import MonthNavigation from "@/components/MonthNavigation";
import DailyConsumptionChart from "@/components/DailyConsumptionChart";
import IncomeAllocationCard from "@/components/IncomeAllocationCard";
import MonthReviewPanel from "@/components/MonthReviewPanel";
import QuickCardAdjustmentModal from "@/components/QuickCardAdjustmentModal";
import PurchaseSimulator from "@/components/PurchaseSimulator";
import QuickExpenseModal from "@/components/QuickExpenseModal";
import MonthSpendCard from "@/components/MonthSpendCard";
import ShoppingListCard from "@/components/ShoppingListCard";
import { buildShoppingPlan, type ShoppingItem } from "@/lib/shopping-list";
import { loadActiveShoppingItems } from "@/lib/shopping-items";
import SpendAdviceCard from "@/components/SpendAdviceCard";
import CategoryBreakdownCard from "@/components/CategoryBreakdownCard";
import FutureCommitmentsCard from "@/components/FutureCommitmentsCard";
import OpenExpensesCard from "@/components/OpenExpensesCard";
import SavingsGoalCard from "@/components/SavingsGoalCard";
import PeriodDiagnosisCard from "@/components/PeriodDiagnosisCard";
import type { CategoryBreakdown } from "@/lib/category-breakdown";
import type { FutureCommitmentMonth } from "@/lib/future-commitments";
import type {
  UpcomingBill,
  UpcomingEndingSoon,
} from "@/lib/upcoming";
import { resolveTimeZone, zonedDateParts } from "@/lib/time";

export const dynamic = "force-dynamic";

function isoDateInTimeZone(date: Date, timeZone: string): string {
  const { year, month, day } = zonedDateParts(date, timeZone);
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

/**
 * O dashboard usa o **ciclo financeiro** como moldura: `?mes=YYYY-MM` é o mês
 * de início do ciclo (ex.: `2026-10` = 15/10–14/11), exibido pelo **mês da
 * fatura** (`novembro de 2026`). Renda, obrigações, avulsos, série e categorias
 * contam pela janela; o cartão entra pelas **compras** (parcela k no ciclo da
 * compra + k−1 meses) e as faturas que **vencem** na janela aparecem numa linha
 * informativa (caixa), fora do consumo. Ciclos futuros podem ser pré-visualizados
 * (previsão com o que já está lançado).
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string | string[] }>;
}) {
  const params = await searchParams;
  const mes = Array.isArray(params.mes) ? params.mes[0] : params.mes;
  const now = new Date();

  let view: DashboardView = { state: "error" };
  let backgroundColor = "hsl(0 0% 45%)";
  let countdownLabel = cycleEndCountdownLabel(0);
  let level: FinanceLevel = "neutral";
  let series: DailySeries | null = null;
  let incomeCents = 0;
  let fixedIncomeCents = 0;
  let variableIncomeCents = 0;
  let consumedCents = 0;
  let projectedCents = 0;
  let fixedExpensesCents = 0;
  let variableExpensesCents = 0;
  let cardExpensesCents = 0;
  let invoicePaymentLabel: string | null = null;
  let localMonthSummary = "Ainda não há dados suficientes para avaliar o mês.";
  let allowance: DailyAllowance | null = null;
  let allowanceWithoutGoal: DailyAllowance | null = null;
  let cycleIncomeCents = 0;
  let spendAdvice: SpendAdvice | null = null;
  let categoryBreakdown: CategoryBreakdown | null = null;
  let cardAdjustmentData: CardAdjustmentData | null = null;
  let futureCommitments: FutureCommitmentMonth[] = [];
  let upcomingBills: UpcomingBill[] = [];
  let endingSoon: UpcomingEndingSoon[] = [];
  let hasFutureCommitments = false;
  let openExpenses: OpenExpensesSummary = { totalCents: 0, count: 0 };
  let shoppingItems: ShoppingItem[] = [];
  let shoppingLoadFailed = false;
  let periodAnalysis: PeriodAnalysis | null = null;
  let cycleStartDay = defaultSettings().cycleStartDay;
  let savingsGoalCents = defaultSettings().savingsGoalCents ?? 0;
  let consumptionMode: ConsumptionMode = defaultSettings().consumptionMode;
  let consumptionView: ConsumptionModeView | null = null;
  let referenceMonthKey = monthKey(now);
  let referenceWindow: CycleWindow | null = null;
  let isCurrentCycle = false;
  let isClosedCycle = false;
  let isFutureCycle = false;
  let isNextCycle = false;
  let isNextDisabled = true;
  let cyclePaceStatusView: CyclePaceStatus | null = null;
  let dailyStatTiles: MonthSpendCardStat[] = [];
  let monthSpendStats: MonthSpendCardStat[] = [];

  try {
    const settings = await getSettings();
    cycleStartDay = settings.cycleStartDay;
    savingsGoalCents = settings.savingsGoalCents ?? 0;
    const reference = resolveCycleReference(mes, now, cycleStartDay);
    referenceMonthKey = reference.cycleKey;
    referenceWindow = reference.window;
    isCurrentCycle = reference.isCurrent;
    isClosedCycle = !reference.isCurrent && !reference.isFuture;
    isFutureCycle = reference.isFuture;
    isNextCycle = reference.isNext;
    isNextDisabled = reference.isFuture;
    // O modo alternativo vale para o ciclo corrente e a prévia futura; no ciclo
    // fechado o card segue no modo renda (comparação histórica).
    consumptionMode = resolveConsumptionMode(
      settings.consumptionMode,
      isClosedCycle,
    );

    const data = await loadCycleDashboardData(reference, now);
    openExpenses = await loadOpenCycleExpenses(now);

    const status = computeFinanceStatus(data);
    backgroundColor = status.color;
    // O contador do card principal segue o estado do ciclo: no corrente, dias
    // até o fim; no futuro, dias até começar; em ciclo fechado, encerrado.
    countdownLabel = reference.isCurrent
      ? cycleEndCountdownLabel(remainingCycleDays(now, cycleStartDay))
      : reference.isFuture
        ? cycleStartCountdownLabel(daysUntilCycleStart(reference.window, now))
        : cycleEndCountdownLabel(0);
    level = status.level;
    series = data.series;
    incomeCents = status.incomeCents;
    fixedIncomeCents = data.fixedIncomeCents;
    variableIncomeCents = data.variableIncomeCents;
    consumedCents = status.consumedCents;
    projectedCents = status.projectedCents;
    fixedExpensesCents = data.fixedExpensesCents;
    variableExpensesCents = data.variableExpensesCents;
    cardExpensesCents = data.cardExpensesCents;
    invoicePaymentLabel = cycleInvoicePaymentLabel(
      data.invoicePaymentCents ?? 0,
    );
    categoryBreakdown = data.categoryBreakdown;
    futureCommitments = data.futureCommitments ?? [];
    upcomingBills = data.upcoming?.bills ?? [];
    endingSoon = data.upcoming?.endingSoon ?? [];
    hasFutureCommitments =
      futureCommitments.some((month) => month.totalCents > 0) ||
      upcomingBills.length > 0 ||
      endingSoon.length > 0;
    localMonthSummary = localMonthReview(
      buildMonthReviewData(
        monthReviewSnapshotFrom(data),
        data.previousMonthsCents,
      ),
    );
    // Ciclo futuro também mostra os números — como previsão (o aviso acima
    // explica); o estado "future" do view model fica só no histórico.
    view = dashboardView({
      dbError: false,
      isFutureMonth: false,
      incomeCents: status.incomeCents,
      hasMovements: data.hasMovements,
      consumedPercent: status.consumedPercent,
      projectedPercent: status.projectedPercent,
      previousPercents: data.previousPercents,
    });

    // Diagnóstico do período: leitura complementar, só no ciclo corrente. Falha
    // aqui esconde o card, mas não derruba o dashboard.
    if (view.state === "ok" && isCurrentCycle && data.hasMovements) {
      try {
        periodAnalysis = await loadPeriodAnalysis({
          data,
          reference,
          now,
        });
      } catch {
        periodAnalysis = null;
      }
    }

    // O card de diária segue o ciclo real; só faz sentido no ciclo corrente ou
    // na previsão do próximo (com a janela inteira por decorrer). O cartão
    // entra como consumo (compras pela data), não como obrigação. Com meta
    // configurada, o cenário principal reserva a meta antes da diária; o
    // comparativo sem meta fica disponível para o card.
    if (isCurrentCycle || reference.isFuture) {
      const scenarios = dailyAllowanceScenarios({
        incomeCents: data.monthlyIncomeCents,
        fixedExpensesCents: data.fixedExpensesCents,
        savingsGoalCents,
        variableSpentCents:
          data.variableExpensesCents + data.cardExpensesCents,
        cycleStartDay,
        now: isCurrentCycle ? now : reference.asOf,
      });
      allowance = scenarios.withGoal;
      allowanceWithoutGoal =
        scenarios.goalCents !== null ? scenarios.withoutGoal : null;
      cycleIncomeCents = data.monthlyIncomeCents;
    }

    // No modo `VARIABLE_BUDGET` o card compara o consumo variável com o que
    // sobra da renda após os gastos fixos. A projeção continua na base renda.
    consumptionView = buildConsumptionModeView({
      mode: consumptionMode,
      incomeCents: data.monthlyIncomeCents,
      fixedExpensesCents: data.fixedExpensesCents,
      variableConsumedCents:
        data.variableExpensesCents + data.cardExpensesCents,
      projectedCents: status.projectedCents,
      remainingDays: allowance?.remainingDays ?? 0,
    });

    // Ritmo do ciclo (% consumido do card principal × ciclo decorrido): a
    // mesma moldura do %, então a comparação é maçã com maçã. Entra DENTRO do
    // card principal (marcador na barra + veredito) — sem card próprio e sem
    // consulta adicional. Só no ciclo corrente.
    if (isCurrentCycle) {
      cyclePaceStatusView = cyclePaceStatus({
        percent: consumptionView?.percent ?? (view.state === "ok" ? view.percent : 0),
        elapsedDays: data.series.elapsedDay,
        daysInCycle: data.series.daysInMonth,
      });
    }

    // Tiles da diária dentro do card principal (o card "Pode gastar por dia"
    // virou dois tiles): "Por dia" (base sem a meta) e, quando há meta,
    // "Por dia c/ meta" — a diária principal. Sem diária (ciclo fechado),
    // nenhum tile. Vêm após a projeção do ciclo.
    dailyStatTiles =
      allowance !== null
        ? allowanceWithoutGoal !== null
          ? [
              {
                key: "daily",
                label: "Por dia",
                value: formatCents(allowanceWithoutGoal.dailyCents),
                detail: null,
              },
              {
                key: "daily-goal",
                label: "Por dia c/ meta",
                value: formatCents(allowance.dailyCents),
                detail: null,
              },
            ]
          : [
              {
                key: "daily",
                label: "Por dia",
                value: formatCents(allowance.dailyCents),
                detail: null,
              },
            ]
        : [];

    // Stats do card principal: modo variável usa os stats do modo; modo renda
    // reconstrói o default do componente — e os tiles da diária entram no fim.
    monthSpendStats = [
      ...(consumptionView?.stats ??
        buildMonthSpendStats({
          incomeCents,
          consumedCents,
          projectedCents,
          consumedPercent:
            consumptionView?.percent ??
            (view.state === "ok" ? view.percent : 0),
        })),
      ...dailyStatTiles,
    ];

    // Um único bloco de recomendação no ciclo corrente: compara o consumo
    // variável do ciclo com o orçamento variável (renda − contas fixas − meta
    // de economia). Sem movimentação não há ritmo a avaliar.
    spendAdvice = data.hasMovements
      ? buildSpendAdvice({
          windowDays: data.series.daysInMonth,
          elapsedDays: data.series.elapsedDay,
          incomeCents: data.monthlyIncomeCents,
          fixedExpensesCents: data.fixedExpensesCents,
          variableConsumedCents:
            data.variableExpensesCents + data.cardExpensesCents,
          savingsGoalCents,
          isCurrentCycle,
        })
      : null;

    // Cartão/fatura fica "em aberto" no ciclo corrente E no **próximo**:
    // cartões com fechamento fora de sincronia com o ciclo têm a fatura em
    // formação competindo no ciclo seguinte. Ciclos fechados e futuros mais
    // distantes continuam sem lançamento (só prévia).
    if (isCurrentCycle || isNextCycle) {
      cardAdjustmentData = await loadCardAdjustmentData(
        invoiceMonthKeyForCycle(referenceMonthKey, cycleStartDay),
        now,
      );
    }
  } catch {
    view = dashboardView({
      dbError: true,
      isFutureMonth: false,
      incomeCents: 0,
      hasMovements: false,
      consumedPercent: 0,
      projectedPercent: 0,
      previousPercents: [],
    });
  }

  // A lista de compras é lida fora do bloco principal: uma falha nela não pode
  // derrubar o dashboard — o bloco apenas vai para `failed`.
  if (view.state === "ok") {
    try {
      shoppingItems = await loadActiveShoppingItems();
    } catch {
      shoppingLoadFailed = true;
    }
  }

  const todayIso = isoDateInTimeZone(now, resolveTimeZone());
  // O plano usa a diária já calculada do ciclo, sem novas consultas financeiras.
  const shoppingPlan =
    shoppingItems.length > 0
      ? buildShoppingPlan(shoppingItems, allowance?.dailyCents ?? 0)
      : null;

  // Sugestões de categoria para o lançamento rápido: fazem sentido no ciclo
  // corrente e no próximo (quando o card aparece); falha cai para [].
  const categorySuggestions =
    isCurrentCycle || isNextCycle ? await loadCategorySuggestions() : [];

  // Guardado realizado do ciclo até hoje (não o orçamento variável inteiro):
  // `max(0, round(B × dias_decorridos / dias_da_janela) − consumo variável)`.
  // Sem diária calculada não há progresso para acompanhar.
  const savingsGoal =
    allowance !== null
      ? savingsGoalProgress({
          goalCents: savingsGoalCents,
          savedCents: savingsGoalSavedCents({
            incomeCents: cycleIncomeCents,
            fixedExpensesCents,
            variableSpentCents: variableExpensesCents + cardExpensesCents,
            elapsedDays: allowance.elapsedDays,
            windowDays: cycleLengthDays(allowance.window),
          }),
          remainingDays: allowance.remainingDays,
        })
      : null;

  // Histórico dos meses fechados que bateram a meta: só faz sentido com meta
  // configurada. Uma falha na leitura não pode derrubar o dashboard — o card
  // continua sem a seção de histórico.
  let savingsGoalHistoryResult: SavingsGoalHistory | null = null;
  if (savingsGoal !== null && savingsGoalCents > 0) {
    try {
      const months = await loadSavingsGoalHistory(now);
      savingsGoalHistoryResult = savingsGoalHistory(months, savingsGoalCents);
    } catch {
      savingsGoalHistoryResult = null;
    }
  }

  // Ritmo recente de consumo do ciclo — base do simulador "Posso comprar?":
  // avulsos + compras do cartão do ciclo, ÷ dias decorridos.
  const usualDailySpend =
    allowance !== null && series !== null
      ? usualDailySpendCents({
          variableSpentCents: variableExpensesCents + cardExpensesCents,
          cardExpensesCents: 0,
          elapsedDays: series.elapsedDay,
        })
      : null;

  // Os blocos disponíveis viram zonas de decisão (Resumo → Ações →
  // Compromissos → Explorar). Cada condicional de exibição vira o estado do
  // bloco: o que não pode ser exibido entra como `error` e fica fora das zonas.
  const blocks: DashboardBlock[] = [
    { id: "month-spend", state: "ok" },
    ...(shoppingPlan !== null
      ? [{ id: "shopping-list" as const, state: "ok" as const }]
      : shoppingLoadFailed
        ? [{ id: "shopping-list" as const, state: "error" as const }]
        : []),
    { id: "spend-advice", state: spendAdvice !== null ? "ok" : "error" },
    {
      id: "quick-expense",
      state: isCurrentCycle || isNextCycle ? "ok" : "error",
    },
    {
      id: "card-adjustment",
      state: cardAdjustmentData !== null ? "ok" : "error",
    },
    { id: "income-allocation", state: "ok" },
    { id: "daily-consumption", state: "ok" },
    {
      id: "category-breakdown",
      state: categoryBreakdown !== null ? "ok" : "error",
    },
    { id: "savings-goal", state: savingsGoal !== null ? "ok" : "error" },
    {
      id: "future-commitments",
      state: hasFutureCommitments ? "ok" : "empty",
    },
    {
      id: "purchase-simulator",
      state: isCurrentCycle && allowance !== null ? "ok" : "error",
    },
    { id: "open-expenses", state: "ok" },
    { id: "month-review", state: "ok" },
  ];
  const { zones } = buildDashboardLayout(blocks);

  const monthSpendCard =
    view.state === "ok" ? (
      <MonthSpendCard
        backgroundColor={
          consumptionView
            ? levelColor(consumptionView.level, consumptionView.colorRatio)
            : backgroundColor
        }
        percent={consumptionView?.percent ?? view.percent}
        level={consumptionView?.level ?? level}
        invoiceDue={invoicePaymentLabel ?? ""}
        countdownLabel={countdownLabel}
        feedback={consumptionView?.feedback ?? view.feedback}
        projectedPercent={view.projectedPercent}
        projectedRisk={view.projectedRisk}
        incomeCents={incomeCents}
        consumedCents={consumedCents}
        projectedCents={projectedCents}
        pace={cyclePaceStatusView ?? undefined}
        stats={monthSpendStats}
        title={consumptionView?.title}
        ariaValueText={consumptionView?.ariaValueText}
        statusNote={consumptionView?.pausePerDayLabel ?? undefined}
      />
    ) : null;

  return (
    <div className="flex w-full flex-col gap-6">
      <MonthNavigation
        monthKey={referenceMonthKey}
        isCurrentMonth={isNextDisabled}
        basePath="/"
        rangeLabel={
          referenceWindow ? cycleRangeLabel(referenceWindow) : undefined
        }
        queryMonthShift={cycleStartDay === 1 ? 0 : 1}
      >
        {isFutureCycle && <CyclePreviewNotice />}

        {view.state === "error" && (
          <section
            role="alert"
            aria-live="assertive"
            className="mx-auto flex min-h-[50vh] w-full max-w-xl flex-col items-center justify-center gap-6 rounded-2xl p-8 text-center"
          >
            <header className="space-y-1">
              <p className="text-sm font-medium uppercase tracking-widest text-subtle">
                FinFam
              </p>
              <h1 className="text-3xl font-bold text-foreground">
                Não foi possível carregar seus dados. Tente novamente.
              </h1>
            </header>

            <RetryButton />
          </section>
        )}

        {view.state === "empty" && (
          <section className="mx-auto flex min-h-[50vh] w-full max-w-xl flex-col items-center justify-center gap-6 rounded-2xl border border-dashed border-border-strong bg-surface p-8 text-center">
            <header className="space-y-1">
              <p className="text-sm font-medium uppercase tracking-widest text-subtle">
                FinFam
              </p>
              <h1 className="text-3xl font-bold text-foreground">
                {emptyStateCopy(view.reason).title}
              </h1>
            </header>

            <p className="text-lg text-foreground-muted">
              {emptyStateCopy(view.reason).body}
            </p>

            <Link
              href={emptyStateCopy(view.reason).ctaHref}
              className="rounded-lg bg-emerald-600 px-6 py-3 text-lg font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              {emptyStateCopy(view.reason).ctaLabel}
            </Link>
          </section>
        )}

        {view.state === "ok" && series !== null && (
          <DashboardZones
            zones={zones}
            renderZone={(zone) => {
              switch (zone.id) {
                case "summary":
                  return (
                    <>
                      {(isCurrentCycle || isFutureCycle) && (
                        <ConsumptionModeToggle
                          initialMode={consumptionMode}
                          cycleStartDay={cycleStartDay}
                        />
                      )}

                      {shoppingPlan !== null ? (
                        <div className="grid gap-6 md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] items-stretch">
                          {monthSpendCard}
                          <ShoppingListCard
                            plan={shoppingPlan}
                            items={shoppingItems}
                            referenceDate={todayIso}
                          />
                        </div>
                      ) : (
                        monthSpendCard
                      )}

                      {spendAdvice !== null && (
                        <SpendAdviceCard advice={spendAdvice} />
                      )}
                    </>
                  );
                case "actions":
                  return (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(isCurrentCycle || isNextCycle) && (
                        <QuickExpenseModal
                          cardOnly={!isCurrentCycle}
                          categorySuggestions={categorySuggestions}
                          cards={cardAdjustmentData?.cards ?? []}
                          referenceMonthKey={referenceMonthKey}
                          windowStart={
                            referenceWindow
                              ? isoDateInTimeZone(
                                  referenceWindow.start,
                                  resolveTimeZone(),
                                )
                              : undefined
                          }
                          windowNextStart={
                            referenceWindow
                              ? isoDateInTimeZone(
                                  referenceWindow.nextStart,
                                  resolveTimeZone(),
                                )
                              : undefined
                          }
                        />
                      )}

                      {cardAdjustmentData !== null && (
                        <QuickCardAdjustmentModal
                          key={referenceMonthKey}
                          cards={cardAdjustmentData.cards}
                          totalsByCard={cardAdjustmentData.totalsByCard}
                          monthKey={cardAdjustmentData.monthKey}
                          isFutureCycle={!isCurrentCycle}
                        />
                      )}
                    </div>
                  );
                case "commitments":
                  return (
                    <>
                      <div className="grid gap-4 md:grid-cols-2">
                        <IncomeAllocationCard
                          incomeCents={incomeCents}
                          fixedIncomeCents={fixedIncomeCents}
                          variableIncomeCents={variableIncomeCents}
                          fixedExpensesCents={fixedExpensesCents}
                          cardExpensesCents={cardExpensesCents}
                          variableExpensesCents={variableExpensesCents}
                        />

                        <DailyConsumptionChart
                          variableDailyCents={series.variableDailyCents}
                          obligationDailyCents={series.obligationDailyCents}
                          elapsedDay={series.elapsedDay}
                          highlightDay={
                            isCurrentCycle ? series.elapsedDay : undefined
                          }
                        />
                      </div>

                      {categoryBreakdown !== null && (
                        <CategoryBreakdownCard breakdown={categoryBreakdown} />
                      )}

                      {savingsGoal !== null && (
                        <SavingsGoalCard
                          progress={savingsGoal}
                          history={savingsGoalHistoryResult}
                        />
                      )}

                      <FutureCommitmentsCard
                        months={futureCommitments}
                        bills={upcomingBills}
                        endingSoon={endingSoon}
                      />

                      {isCurrentCycle &&
                        allowance !== null &&
                        series !== null && (
                          <PurchaseSimulator
                            key={referenceMonthKey}
                            freeBudgetCents={allowance.freeBudgetCents}
                            dailyCents={allowance.dailyCents}
                            remainingDays={allowance.remainingDays}
                            usualDailySpendCents={usualDailySpend}
                            savingsGoalCents={savingsGoalCents}
                            savingsGoalSavedCents={
                              savingsGoal?.savedCents ?? 0
                            }
                          />
                        )}

                      <OpenExpensesCard
                        summary={openExpenses}
                        emptyLabel={monthLabel(referenceMonthKey)}
                      />
                    </>
                  );
                case "explore":
                  return (
                    <>
                      {periodAnalysis !== null && (
                        <PeriodDiagnosisCard
                          key={referenceMonthKey}
                          view={periodAnalysisView(periodAnalysis)}
                          monthKey={referenceMonthKey}
                        />
                      )}

                      <MonthReviewPanel
                        key={referenceMonthKey}
                        monthKey={referenceMonthKey}
                        eligible={isClosedCycle}
                        localSummary={localMonthSummary}
                      />
                    </>
                  );
                default:
                  return null;
              }
            }}
          />
        )}
      </MonthNavigation>
    </div>
  );
}
