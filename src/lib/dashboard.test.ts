import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, captureClosedMonthsMock } = vi.hoisted(() => ({
  prismaMock: {
    income: { findMany: vi.fn() },
    variableIncome: { findMany: vi.fn() },
    fixedExpense: { findMany: vi.fn() },
    variableExpense: { findMany: vi.fn() },
    cardPurchase: { findMany: vi.fn() },
    monthlySnapshot: { findMany: vi.fn(), findUnique: vi.fn() },
    appSettings: { findUnique: vi.fn() },
  },
  captureClosedMonthsMock: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
  captureClosedMonths: captureClosedMonthsMock,
}));

import {
  loadCycleAllowance,
  loadCycleDashboardData,
  loadCurrentMonthPace,
  loadDashboardData,
  loadOpenCycleExpenses,
  loadSavingsGoalHistory,
  resolveCycleReference,
} from "./dashboard";
import { savingsGoalHistory } from "./savings-goal";
import { computeFinanceStatus, dashboardView } from "./finance";
import { buildMonthSpendStats } from "./month-spend";

const referenceDate = new Date(Date.UTC(2026, 9, 15, 12)); // outubro/2026

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.variableExpense.findMany.mockResolvedValue([]);
  prismaMock.variableIncome.findMany.mockResolvedValue([]);
  prismaMock.cardPurchase.findMany.mockResolvedValue([]);
  prismaMock.monthlySnapshot.findMany.mockResolvedValue([]);
  // Default: não há snapshot do mês de referência — o ramo de mês fechado cai
  // para a captura e, sem snapshot completo, para o cálculo ao vivo.
  prismaMock.monthlySnapshot.findUnique.mockResolvedValue(null);
  captureClosedMonthsMock.mockResolvedValue(undefined);
});

describe("loadDashboardData — vigência", () => {
  it("não soma entrada inativa", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 100000, active: false, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(referenceDate);

    expect(data.monthlyIncomeCents).toBe(0);
  });

  it("não soma entrada com startMonth futuro", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 100000, active: true, startMonth: "2027-01", endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(referenceDate);

    expect(data.monthlyIncomeCents).toBe(0);
  });

  it("não soma entrada com endMonth passado", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 100000, active: true, startMonth: null, endMonth: "2026-09" },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(referenceDate);

    expect(data.monthlyIncomeCents).toBe(0);
  });

  it("soma a entrada vigente no mês, inclusive nos limites", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 100000, active: true, startMonth: "2026-10", endMonth: "2026-10" },
      { id: "2", amountCents: 50000, active: true, startMonth: "2026-01", endMonth: null },
      { id: "3", amountCents: 25000, active: true, startMonth: null, endMonth: "2026-12" },
      { id: "4", amountCents: 9900, active: false, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(referenceDate);

    expect(data.monthlyIncomeCents).toBe(175000);
  });

  it("aplica a mesma vigência às saídas fixas", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "a", amountCents: 30000, dueDay: 10, active: true, startMonth: "2026-10", endMonth: null },
      { id: "b", amountCents: 80000, dueDay: 5, active: true, startMonth: "2026-11", endMonth: null },
      { id: "c", amountCents: 10000, dueDay: 1, active: false, startMonth: null, endMonth: null },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.fixedExpensesCents).toBe(30000);
  });

  it("separa as entradas fixas das avulsas, somando ao total", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 100000, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([
      { id: "v1", amountCents: 25000, date: new Date(Date.UTC(2026, 9, 3, 12)) },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.fixedIncomeCents).toBe(100000);
    expect(data.variableIncomeCents).toBe(25000);
    expect(data.fixedIncomeCents + data.variableIncomeCents).toBe(
      data.monthlyIncomeCents,
    );
  });

  it("soma entradas avulsas do mês à renda mensal", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 100000, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([
      {
        id: "v1",
        description: "Vendi a bicicleta",
        amountCents: 25000,
        date: new Date(Date.UTC(2026, 9, 3, 12)),
      },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.monthlyIncomeCents).toBe(125000);
    const [args] = prismaMock.variableIncome.findMany.mock.calls[0];
    expect(args.where.date.gte.toISOString()).toBe(
      "2026-10-01T03:00:00.000Z",
    );
    expect(args.where.date.lt.toISOString()).toBe(
      "2026-11-01T03:00:00.000Z",
    );
  });
});

interface Row {
  amountCents: number;
  paymentMethod: string;
  date: Date;
}

describe("loadDashboardData — gastos avulsos", () => {
  it("não conta CREDIT e conta CASH/DEBIT/PIX (SPEC §3.3)", async () => {
    const date = new Date(Date.UTC(2026, 9, 5, 12));
    const rows: Row[] = [
      { amountCents: 5000, paymentMethod: "CREDIT", date },
      { amountCents: 1000, paymentMethod: "PIX", date },
      { amountCents: 200, paymentMethod: "DEBIT", date },
      { amountCents: 50, paymentMethod: "CASH", date },
    ];
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockImplementation(
      async ({ where }: { where?: { paymentMethod?: { in?: string[] } } }) => {
        const allowed = where?.paymentMethod?.in;
        return rows.filter(
          (row) => !allowed || allowed.includes(row.paymentMethod),
        );
      },
    );

    const data = await loadDashboardData(referenceDate);

    expect(data.variableExpensesCents).toBe(1250);
  });

  it("exclui CREDIT do filtro enviado ao banco", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    await loadDashboardData(referenceDate);

    const [args] = prismaMock.variableExpense.findMany.mock.calls[0];
    expect(args.where.paymentMethod.in).toEqual(["CASH", "DEBIT", "PIX"]);
  });
});

describe("loadDashboardData — calendário no fuso do Brasil", () => {
  it("consulta outubro quando em Brasília ainda é 31/10 (TZ=UTC)", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    await loadDashboardData(new Date("2026-11-01T02:30:00Z"));

    const [variableArgs] = prismaMock.variableExpense.findMany.mock.calls[0];
    expect(variableArgs.where.date.gte.toISOString()).toBe(
      "2026-10-01T03:00:00.000Z",
    );
    expect(variableArgs.where.date.lt.toISOString()).toBe(
      "2026-11-01T03:00:00.000Z",
    );

    const [snapshotArgs] = prismaMock.monthlySnapshot.findMany.mock.calls[0];
    expect(snapshotArgs.where.monthKey).toEqual({
      gte: "2026-06",
      lt: "2026-10",
    });
  });

  it("vira o mês na meia-noite de Brasília (TZ=UTC)", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    await loadDashboardData(new Date("2026-11-01T03:00:00Z"));

    const [variableArgs] = prismaMock.variableExpense.findMany.mock.calls[0];
    expect(variableArgs.where.date.gte.toISOString()).toBe(
      "2026-11-01T03:00:00.000Z",
    );
    expect(variableArgs.where.date.lt.toISOString()).toBe(
      "2026-12-01T03:00:00.000Z",
    );

    const [snapshotArgs] = prismaMock.monthlySnapshot.findMany.mock.calls[0];
    expect(snapshotArgs.where.monthKey).toEqual({
      gte: "2026-07",
      lt: "2026-11",
    });
  });
});

describe("loadDashboardData — série diária", () => {
  it("monta a série com um valor por dia e soma igual ao consumido", async () => {
    const date = new Date(Date.UTC(2026, 9, 5, 12));
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 310000, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "f", amountCents: 10000, dueDay: 10, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.variableExpense.findMany.mockResolvedValue([
      { amountCents: 5000, paymentMethod: "PIX", date },
    ]);

    const data = await loadDashboardData(new Date(Date.UTC(2026, 9, 15, 12)));

    expect(data.series.dailyExpensesCents).toHaveLength(31);
    expect(data.series.dailyExpensesCents[4]).toBe(5000);
    expect(data.series.dailyExpensesCents[9]).toBe(10000);
    const seriesSum = data.series.dailyExpensesCents.reduce(
      (total, value) => total + value,
      0,
    );
    expect(seriesSum).toBe(computeFinanceStatus(data).consumedCents);
    expect(data.series.totalExpensesCents).toBe(seriesSum);
  });
});

describe("loadDashboardData — hasMovements", () => {
  it("é falso quando só há renda fixa cadastrada", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 100000, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(referenceDate);

    expect(data.hasMovements).toBe(false);
  });

  it("é verdadeiro com despesa fixa vigente", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "f", amountCents: 10000, dueDay: 5, active: true, startMonth: null, endMonth: null },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.hasMovements).toBe(true);
  });

  it("é verdadeiro com despesa avulsa no mês", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockResolvedValue([
      { amountCents: 5000, paymentMethod: "PIX", date: new Date(Date.UTC(2026, 9, 5, 12)) },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.hasMovements).toBe(true);
  });

  it("é verdadeiro com parcela de cartão no mês", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p",
        description: "Compra",
        amountCents: 10000,
        purchaseDate: new Date(Date.UTC(2026, 8, 10, 12)),
        category: null,
        installmentNumber: 1,
        installmentsTotal: 1,
        card: { id: "c1", name: "Nubank", closingDay: 20, dueDay: 5 },
      },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.cardExpensesCents).toBe(10000);
    expect(data.hasMovements).toBe(true);
  });

  it("é verdadeiro com entrada avulsa no mês", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([
      { id: "v", amountCents: 5000, date: new Date(Date.UTC(2026, 9, 3, 12)) },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.hasMovements).toBe(true);
  });
});

describe("loadCycleAllowance — diária restante (regressão #231, moldura do ciclo)", () => {
  const card = { id: "c1", name: "Nubank", closingDay: 20, dueDay: 5 };

  it("conta a compra pelo ciclo da data e ignora a fatura antiga (vencimento fora da compra)", async () => {
    // cycleStartDay = 20 e hoje 05/03/2026 → ciclo 20/02–19/03. A compra de
    // 25/02 cai neste ciclo (pela data); a de 10/01 é do ciclo anterior, mesmo
    // que a fatura dela vença em 05/03.
    prismaMock.appSettings.findUnique.mockResolvedValue({
      id: "singleton",
      cycleStartDay: 20,
      consumptionMode: "INCOME",
    });
    prismaMock.income.findMany.mockResolvedValue([
      { id: "i", amountCents: 1000000, receiveDay: 20, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockResolvedValue([
      { amountCents: 20000, paymentMethod: "PIX", date: new Date("2026-03-03T12:00:00.000Z") },
    ]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p-jan",
        description: "Compra antiga",
        amountCents: 1000000,
        purchaseDate: new Date("2026-01-10T12:00:00.000Z"),
        category: null,
        installmentNumber: 1,
        installmentsTotal: 1,
        card,
      },
      {
        id: "p-fev",
        description: "Compra do ciclo",
        amountCents: 220000,
        purchaseDate: new Date("2026-02-25T12:00:00.000Z"),
        category: null,
        installmentNumber: 1,
        installmentsTotal: 1,
        card,
      },
    ]);

    const allowance = await loadCycleAllowance(
      new Date("2026-03-05T15:00:00.000Z"),
    );

    // Consumo do ciclo: compra de 25/02 (R$ 2.200,00) + avulso de 03/03.
    expect(allowance.freeBudgetCents).toBe(760000);
    expect(allowance.dailyCents).toBeGreaterThan(0);
  });

  it("mantém diária 0 quando o orçamento do ciclo realmente esgota", async () => {
    prismaMock.appSettings.findUnique.mockResolvedValue({
      id: "singleton",
      cycleStartDay: 1,
      consumptionMode: "INCOME",
    });
    prismaMock.income.findMany.mockResolvedValue([
      { id: "i", amountCents: 500000, receiveDay: 1, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p",
        description: "Compra",
        amountCents: 500000,
        purchaseDate: new Date("2026-03-10T12:00:00.000Z"),
        category: null,
        installmentNumber: 1,
        installmentsTotal: 1,
        card,
      },
    ]);

    const allowance = await loadCycleAllowance(
      new Date("2026-03-25T15:00:00.000Z"),
    );

    expect(allowance.freeBudgetCents).toBe(0);
    expect(allowance.dailyCents).toBe(0);
  });

  it("soma entradas avulsas da janela do ciclo ao orçamento livre", async () => {
    // cycleStartDay = 20 e hoje 25/03 → ciclo 20/03–19/04; a janela superior
    // limita em "amanhã" (26/03), como nos gastos avulsos.
    prismaMock.appSettings.findUnique.mockResolvedValue({
      id: "singleton",
      cycleStartDay: 20,
      consumptionMode: "INCOME",
    });
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([
      { id: "v1", amountCents: 30000, date: new Date("2026-03-21T12:00:00.000Z") },
      { id: "v2", amountCents: 9999, date: new Date("2026-03-25T12:00:00.000Z") },
    ]);

    const allowance = await loadCycleAllowance(
      new Date("2026-03-25T15:00:00.000Z"),
    );

    expect(allowance.freeBudgetCents).toBe(39999);
    expect(allowance.hasData).toBe(true);
    const [args] = prismaMock.variableIncome.findMany.mock.calls[0];
    expect(args.where.date.gte.toISOString()).toBe(
      "2026-03-20T03:00:00.000Z",
    );
    expect(args.where.date.lt.toISOString()).toBe(
      "2026-03-26T03:00:00.000Z",
    );
  });
});

describe("loadCurrentMonthPace — % do mês calendário", () => {
  it("agrega a moldura do mês (ciclo com início dia 1) e devolve a view do ritmo", async () => {
    // Hoje 15/12/2026 (12:00 UTC = 09:00 BRT): dia 15 de 31 → 48% decorrido.
    const now = new Date("2026-12-15T12:00:00.000Z");
    prismaMock.income.findMany.mockResolvedValue([
      // Salário no dia 5: 05/12 ∈ mês; bônus no dia 25: fora (futuro).
      { id: "i1", amountCents: 500000, receiveDay: 5, active: true, startMonth: null, endMonth: null },
      { id: "i2", amountCents: 200000, receiveDay: 25, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "f1", amountCents: 100000, dueDay: 10, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.variableExpense.findMany.mockResolvedValue([
      { amountCents: 20000, paymentMethod: "PIX", date: new Date("2026-12-10T12:00:00.000Z") },
    ]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p1",
        description: "Compra",
        amountCents: 30000,
        purchaseDate: new Date("2026-12-02T12:00:00.000Z"),
        category: null,
        installmentNumber: 1,
        installmentsTotal: 1,
        card: { id: "c1", name: "Fran", closingDay: 1, dueDay: 13 },
      },
    ]);

    const view = await loadCurrentMonthPace(now);

    // Renda do mês pelas ocorrências (mesma regra do ciclo): salário 05/12 e
    // bônus 25/12 ocorrem no mês → 700.000. Consumo: 100.000 fixa + 20.000
    // avulso + 30.000 cartão = 150.000 → 21%.
    expect(view?.percentLabel).toBe("21% da renda do mês consumida");
    // Mês decorrido: 15/31 = 48%.
    expect(view?.elapsedLabel).toBe("Mês decorrido: 48% · dia 15 de 31");
    // 21% <= 48% → dentro do ritmo.
    expect(view?.paceLabel).toBe("Dentro do ritmo do mês.");

    // A janela de avulsos é a do mês calendário: [01/12, 16/12) — avulsos
    // acumulam até hoje.
    const [veArgs] = prismaMock.variableExpense.findMany.mock.calls[0];
    expect(veArgs.where.date.gte.toISOString()).toBe(
      "2026-12-01T03:00:00.000Z",
    );
    expect(veArgs.where.date.lt.toISOString()).toBe("2026-12-16T03:00:00.000Z");
  });

  it("sem dados do mês devolve a view no-data com o mês decorrido factual", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([]);

    const view = await loadCurrentMonthPace(
      new Date("2026-12-15T12:00:00.000Z"),
    );

    expect(view?.state).toBe("no-data");
    expect(view?.percentLabel).toBe("Sem dados do mês");
    expect(view?.elapsedLabel).toBe("Mês decorrido: 48% · dia 15 de 31");
  });
});

describe("loadDashboardData — gastos por categoria", () => {
  // Relógio fixado: o gate "mês corrente" (`monthKey(referenceDate) ===
  // monthKey(new Date())`) não pode depender do relógio real de CI — senão
  // outubro/2026 vira mês fechado e o ramo de snapshot faz consultas extras.
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(referenceDate);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("expõe categoryBreakdown sem nenhuma consulta adicional", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 500000, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "f", amountCents: 120000, category: "Moradia", dueDay: 10, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.variableExpense.findMany.mockResolvedValue([
      { amountCents: 6000, category: "Mercado", paymentMethod: "PIX", date: new Date(Date.UTC(2026, 9, 5, 12)) },
    ]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p",
        description: "Compra",
        amountCents: 60000,
        purchaseDate: new Date(Date.UTC(2026, 8, 10, 12)),
        category: "Lazer",
        installmentsTotal: 1,
        card: { id: "c", name: "Nubank", closingDay: 20, dueDay: 5 },
      },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.categoryBreakdown.monthKey).toBe("2026-10");
    expect(data.categoryBreakdown.totalCents).toBe(186000);
    expect(data.categoryBreakdown.totalCents).toBe(
      computeFinanceStatus(data).consumedCents,
    );

    expect(prismaMock.income.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.fixedExpense.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.variableExpense.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.variableIncome.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.cardPurchase.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.monthlySnapshot.findMany).toHaveBeenCalledTimes(1);
  });
});

describe("loadDashboardData — categorias dos snapshots", () => {
  it("carrega as categorias de cada mês fechado da janela", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.monthlySnapshot.findMany.mockResolvedValue([
      {
        monthKey: "2026-09",
        incomeCents: 500000,
        consumedCents: 120000,
        consumedPercent: 24,
        categories: [
          { categoryKey: "mercado", categoryLabel: "Mercado", amountCents: 80000 },
          { categoryKey: "lazer", categoryLabel: "Lazer", amountCents: 40000 },
        ],
      },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.snapshots[0].categories).toEqual([
      { category: "Mercado", amountCents: 80000 },
      { category: "Lazer", amountCents: 40000 },
    ]);
    const [args] = prismaMock.monthlySnapshot.findMany.mock.calls[0];
    expect(args.include).toEqual({
      categories: { orderBy: { amountCents: "desc" } },
    });
  });
});

describe("loadDashboardData — consumo disponível", () => {
  it("expõe entradas − fixas e a média diária do mês", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 500000, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "f", amountCents: 300000, dueDay: 10, active: true, startMonth: null, endMonth: null },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.consumption.availableCents).toBe(200000);
    expect(data.consumption.dailyByMonthCents).toBe(6452);
    expect(data.consumption.overCommitted).toBe(false);
  });

  it("marca overCommitted e zera as médias quando as fixas cobrem a renda", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "1", amountCents: 300000, active: true, startMonth: null, endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "f", amountCents: 300000, dueDay: 10, active: true, startMonth: null, endMonth: null },
    ]);

    const data = await loadDashboardData(referenceDate);

    expect(data.consumption.availableCents).toBe(0);
    expect(data.consumption.overCommitted).toBe(true);
    expect(data.consumption.dailyByMonthCents).toBe(0);
    expect(data.consumption.dailyByCycleCents ?? 0).toBe(0);
  });
});

describe("loadDashboardData — mês fechado lê o snapshot imutável", () => {
  // Setembro/2026 é mês fechado em relação a outubro/2026 (mês corrente dos testes).
  const closedReference = new Date(Date.UTC(2026, 8, 15, 12));

  function completeSnapshotRow() {
    const days = 30;
    return {
      id: "s1",
      monthKey: "2026-09",
      incomeCents: 500000,
      fixedIncomeCents: 500000,
      variableIncomeCents: 0,
      fixedExpensesCents: 120000,
      variableExpensesCents: 30000,
      cardExpensesCents: 0,
      consumedCents: 150000,
      consumedPercent: 30,
      consumptionAvailableCents: 380000,
      dailyAverageCents: 12667,
      daysInMonth: days,
      variableDailyCents: Array.from({ length: days }, (_, index) =>
        index === 4 ? 30000 : 0,
      ),
      obligationDailyCents: Array.from({ length: days }, (_, index) =>
        index === 9 ? 120000 : 0,
      ),
      createdAt: new Date(),
      updatedAt: new Date(),
      categories: [
        {
          id: "c1",
          monthKey: "2026-09",
          categoryKey: "moradia",
          categoryLabel: "Moradia",
          amountCents: 120000,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: "c2",
          monthKey: "2026-09",
          categoryKey: "mercado",
          categoryLabel: "Mercado",
          amountCents: 30000,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    };
  }

  it("usa o snapshot do mês fechado sem tocar nas tabelas vivas", async () => {
    prismaMock.monthlySnapshot.findUnique.mockResolvedValue(
      completeSnapshotRow(),
    );

    const data = await loadDashboardData(closedReference);

    expect(data.monthlyIncomeCents).toBe(500000);
    expect(data.fixedIncomeCents).toBe(500000);
    expect(data.fixedExpensesCents).toBe(120000);
    expect(data.variableExpensesCents).toBe(30000);
    expect(data.series.elapsedDay).toBe(30);
    expect(data.series.variableDailyCents[4]).toBe(30000);
    expect(data.series.obligationDailyCents[9]).toBe(120000);
    expect(data.series.dailyExpensesCents[9]).toBe(120000);
    expect(data.hasMovements).toBe(true);
    expect(data.categoryBreakdown.items).toEqual([
      { category: "Moradia", amountCents: 120000 },
      { category: "Mercado", amountCents: 30000 },
    ]);

    // Nem recalculou ao vivo, nem precisou capturar.
    expect(prismaMock.income.findMany).not.toHaveBeenCalled();
    expect(prismaMock.fixedExpense.findMany).not.toHaveBeenCalled();
    expect(captureClosedMonthsMock).not.toHaveBeenCalled();
  });

  it("cai no cálculo ao vivo quando o snapshot é legado (sem série diária)", async () => {
    const legacy = completeSnapshotRow();
    legacy.daysInMonth = 0;
    legacy.fixedIncomeCents = 0;
    legacy.variableIncomeCents = 0;
    legacy.variableDailyCents = [];
    legacy.obligationDailyCents = [];
    prismaMock.monthlySnapshot.findUnique.mockResolvedValue(legacy);
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(closedReference);

    // Tentou capturar; sem snapshot completo, seguiu ao vivo.
    expect(captureClosedMonthsMock).toHaveBeenCalled();
    expect(prismaMock.income.findMany).toHaveBeenCalled();
    expect(data.monthlyIncomeCents).toBe(0);
  });
});

describe("loadDashboardData — janela do ciclo para avulsos (ciclo ≠ mês)", () => {
  // Relógio fixado: o gate "mês corrente" (`monthKey(referenceDate) ===
  // monthKey(new Date())`) não pode depender do relógio real de CI.
  const day15 = new Date("2026-10-15T12:00:00.000Z");

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(day15);
    prismaMock.appSettings.findUnique.mockResolvedValue({
      id: "singleton",
      cycleStartDay: 15,
      consumptionMode: "INCOME",
    });
    prismaMock.income.findMany.mockResolvedValue([
      {
        id: "i",
        amountCents: 300000,
        active: true,
        startMonth: null,
        endMonth: null,
      },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("no dia 15 conta só o avulso lançado no dia 15, não o do dia 10", async () => {
    prismaMock.variableExpense.findMany.mockResolvedValue([
      {
        amountCents: 70000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 10, 12)),
      },
      {
        amountCents: 15000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 15, 12)),
      },
    ]);

    const data = await loadDashboardData(day15);

    expect(data.variableExpensesCents).toBe(15000);
  });

  it("no dia 5 conta os avulsos do ciclo 15/09–05/10 e exclui o do dia 6 (amanhã)", async () => {
    vi.setSystemTime(new Date("2026-10-05T12:00:00.000Z"));
    prismaMock.variableExpense.findMany.mockResolvedValue([
      {
        amountCents: 1000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 8, 20, 12)),
      },
      {
        amountCents: 2000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 1, 12)),
      },
      {
        amountCents: 4000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 5, 12)),
      },
      {
        amountCents: 8000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 6, 12)),
      },
    ]);

    const data = await loadDashboardData(new Date("2026-10-05T12:00:00.000Z"));

    // 20/09 + 01/10 + 05/10 entram; o avulso do dia 06/10 é posterior a hoje.
    expect(data.variableExpensesCents).toBe(7000);
    // A consulta cobre a união: começa no início do ciclo (mês anterior).
    const [args] = prismaMock.variableExpense.findMany.mock.calls[0];
    expect(args.where.date.gte.toISOString()).toBe("2026-09-15T03:00:00.000Z");
    expect(args.where.date.lt.toISOString()).toBe("2026-11-01T03:00:00.000Z");
  });

  it("venda lançada antes do ciclo não dilui a renda (denominador segue o ciclo)", async () => {
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([
      {
        id: "v1",
        amountCents: 50000,
        date: new Date(Date.UTC(2026, 9, 10, 12)),
      },
    ]);

    const data = await loadDashboardData(day15);

    expect(data.variableIncomeCents).toBe(0);
    expect(data.monthlyIncomeCents).toBe(300000);
  });

  it("venda lançada no dia 1 do ciclo entra no denominador da renda", async () => {
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([
      {
        id: "v1",
        amountCents: 50000,
        date: new Date(Date.UTC(2026, 9, 10, 12)),
      },
      {
        id: "v2",
        amountCents: 20000,
        date: new Date(Date.UTC(2026, 9, 15, 12)),
      },
    ]);

    const data = await loadDashboardData(day15);

    expect(data.variableIncomeCents).toBe(20000);
    expect(data.monthlyIncomeCents).toBe(320000);
  });

  it("hasMovements fica true só com avulso de 10/10 (fora do ciclo) e nenhuma fixa", async () => {
    prismaMock.variableExpense.findMany.mockResolvedValue([
      {
        amountCents: 70000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 10, 12)),
      },
    ]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(day15);

    expect(data.hasMovements).toBe(true);
    expect(data.variableExpensesCents).toBe(0);
  });

  it("série diária segue o eixo civil: outubro inclui o avulso do dia 10 e exclui o de 20/09", async () => {
    prismaMock.variableExpense.findMany.mockResolvedValue([
      {
        amountCents: 70000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 10, 12)),
      },
      {
        amountCents: 9000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 8, 20, 12)),
      },
    ]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(day15);

    expect(data.series.variableDailyCents[9]).toBe(70000);
    const seriesSum = data.series.variableDailyCents.reduce(
      (total, value) => total + value,
      0,
    );
    expect(seriesSum).toBe(70000);
    // Nenhum dos dois está no ciclo iniciado em 15/10: o `%` zera.
    expect(data.variableExpensesCents).toBe(0);
  });

  it("com cycleStartDay = 1 a janela continua sendo o mês calendário", async () => {
    prismaMock.appSettings.findUnique.mockResolvedValue({
      id: "singleton",
      cycleStartDay: 1,
      consumptionMode: "INCOME",
    });
    prismaMock.variableExpense.findMany.mockResolvedValue([
      {
        amountCents: 70000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 10, 12)),
      },
      {
        amountCents: 15000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 15, 12)),
      },
    ]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(day15);

    expect(data.variableExpensesCents).toBe(85000);
    const [args] = prismaMock.variableExpense.findMany.mock.calls[0];
    expect(args.where.date.gte.toISOString()).toBe("2026-10-01T03:00:00.000Z");
    expect(args.where.date.lt.toISOString()).toBe("2026-11-01T03:00:00.000Z");
  });
});

describe("loadDashboardData — regressão: dia 1 do ciclo não herda o consumo do mês anterior", () => {
  // Relógio fixado: 15/10/2026 é o dia 1 do ciclo (`cycleStartDay = 15`).
  const day1OfCycle = new Date("2026-10-15T12:00:00.000Z");

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(day1OfCycle);
    prismaMock.appSettings.findUnique.mockResolvedValue({
      id: "singleton",
      cycleStartDay: 15,
      consumptionMode: "INCOME",
    });
    prismaMock.income.findMany.mockResolvedValue([
      {
        id: "i",
        amountCents: 300000,
        active: true,
        startMonth: null,
        endMonth: null,
      },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sintoma "a virada de mês não aconteceu": no dia 1 do ciclo (15/10) o card zera e fica verde em vez de herdar o consumo de 01–14/10', async () => {
    prismaMock.variableExpense.findMany.mockResolvedValue([
      {
        amountCents: 70000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 10, 12)),
      },
    ]);

    const data = await loadDashboardData(day1OfCycle);
    const status = computeFinanceStatus(data);

    expect(data.hasMovements).toBe(true);
    expect(status.consumedCents).toBe(0);
    expect(status.consumedPercent).toBe(0);
    expect(status.level).toBe("green");
    expect(status.color).toBe("hsl(120 65% 42%)");

    const consumed = buildMonthSpendStats({
      incomeCents: status.incomeCents,
      consumedCents: status.consumedCents,
      projectedCents: status.projectedCents,
      consumedPercent: status.consumedPercent,
    }).find((stat) => stat.key === "consumed");
    expect(consumed?.label).toBe("Já consumido");
    expect(consumed?.value.replace(/\u00a0/g, " ")).toBe("R$ 0,00");

    // O gráfico diário de outubro ainda exibe o avulso do dia 10 (eixo civil).
    expect(data.series.variableDailyCents[9]).toBe(70000);

    // Não cai no estado vazio "Renda cadastrada, sem gastos".
    const view = dashboardView({
      dbError: false,
      isFutureMonth: false,
      incomeCents: status.incomeCents,
      hasMovements: data.hasMovements,
      consumedPercent: status.consumedPercent,
      projectedPercent: status.projectedPercent,
      previousPercents: data.previousPercents,
    });
    expect(view.state).toBe("ok");
  });

  it("com avulso de R$ 150 lançado no dia 15, 'Já consumido' mostra R$ 150,00 com detalhe '5% da renda'", async () => {
    prismaMock.variableExpense.findMany.mockResolvedValue([
      {
        amountCents: 15000,
        paymentMethod: "PIX",
        date: new Date(Date.UTC(2026, 9, 15, 12)),
      },
    ]);

    const data = await loadDashboardData(day1OfCycle);
    const status = computeFinanceStatus(data);

    expect(status.consumedCents).toBe(15000);
    expect(status.consumedPercent).toBe(5);

    const consumed = buildMonthSpendStats({
      incomeCents: status.incomeCents,
      consumedCents: status.consumedCents,
      projectedCents: status.projectedCents,
      consumedPercent: status.consumedPercent,
    }).find((stat) => stat.key === "consumed");
    expect(consumed?.value.replace(/\u00a0/g, " ")).toBe("R$ 150,00");
    expect(consumed?.detail).toBe("5% da renda");
  });

  it("com despesa fixa de R$ 900 e nenhum avulso no ciclo, o percentual é 30% e o nível verde (fixas valem 100%, SPEC §5)", async () => {
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      {
        id: "f",
        amountCents: 90000,
        dueDay: 5,
        active: true,
        startMonth: null,
        endMonth: null,
      },
    ]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);

    const data = await loadDashboardData(day1OfCycle);
    const status = computeFinanceStatus(data);

    expect(status.consumedCents).toBe(90000);
    expect(status.consumedPercent).toBe(30);
    expect(status.level).toBe("green");
  });
});

describe("resolveCycleReference — ?mes é o mês de início do ciclo", () => {
  const now = new Date("2026-10-16T15:00:00.000Z");

  it("sem mes usa o ciclo corrente e acumula até agora", () => {
    const reference = resolveCycleReference(undefined, now, 15);

    expect(reference.cycleKey).toBe("2026-10");
    expect(reference.window.start.toISOString()).toBe(
      "2026-10-15T03:00:00.000Z",
    );
    expect(reference.window.end.toISOString()).toBe(
      "2026-11-14T03:00:00.000Z",
    );
    expect(reference.isCurrent).toBe(true);
    expect(reference.isFuture).toBe(false);
    expect(reference.isNext).toBe(false);
    expect(reference.asOf).toBe(now);
  });

  it("no dia 05/10 o ciclo corrente ainda é o de setembro", () => {
    const reference = resolveCycleReference(
      undefined,
      new Date("2026-10-05T15:00:00.000Z"),
      15,
    );

    expect(reference.cycleKey).toBe("2026-09");
    expect(reference.window.end.toISOString()).toBe(
      "2026-10-14T03:00:00.000Z",
    );
  });

  it("ciclo fechado cobre a janela inteira (asOf = próximo início)", () => {
    const reference = resolveCycleReference("2026-09", now, 15);

    expect(reference.cycleKey).toBe("2026-09");
    expect(reference.isCurrent).toBe(false);
    expect(reference.isFuture).toBe(false);
    expect(reference.isNext).toBe(false);
    expect(reference.asOf.toISOString()).toBe("2026-10-15T03:00:00.000Z");
  });

  it("ciclo futuro é sinalizado sem dados", () => {
    const reference = resolveCycleReference("2026-11", now, 15);

    expect(reference.isFuture).toBe(true);
    expect(reference.asOf.toISOString()).toBe("2026-11-15T03:00:00.000Z");
  });

  it("o ciclo imediatamente seguinte é isNext (aberto para cartão)", () => {
    const reference = resolveCycleReference("2026-11", now, 15);

    expect(reference.isFuture).toBe(true);
    expect(reference.isNext).toBe(true);
  });

  it("ciclo futuro mais distante não é isNext (só prévia)", () => {
    const reference = resolveCycleReference("2026-12", now, 15);

    expect(reference.isFuture).toBe(true);
    expect(reference.isNext).toBe(false);
  });

  it("mes inválido cai no ciclo corrente", () => {
    expect(resolveCycleReference("2026-13", now, 15).cycleKey).toBe("2026-10");
    expect(resolveCycleReference("abc", now, 15).cycleKey).toBe("2026-10");
  });

  it("com cycleStartDay = 1 a moldura é o mês calendário", () => {
    expect(resolveCycleReference("2026-09", now, 1).cycleKey).toBe("2026-09");
    expect(resolveCycleReference(undefined, now, 1).cycleKey).toBe("2026-10");
    // O próximo ciclo é o mês seguinte e também é isNext.
    expect(resolveCycleReference("2026-11", now, 1).isNext).toBe(true);
  });
});

describe("loadCycleDashboardData — moldura do ciclo", () => {
  const now = new Date("2026-10-16T15:00:00.000Z");
  const reference = resolveCycleReference(undefined, now, 15);

  it("conta fixas e entradas pela ocorrência do dia na janela; avulsos pela data", async () => {
    prismaMock.income.findMany.mockResolvedValue([
      { id: "s1", amountCents: 528000, receiveDay: 5, active: true, startMonth: "2026-10", endMonth: null },
      { id: "s2", amountCents: 450000, receiveDay: 20, active: true, startMonth: "2026-10", endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "carro", amountCents: 135000, dueDay: 9, category: "Carro", active: true, startMonth: "2026-10", endMonth: null },
      { id: "agua", amountCents: 25000, dueDay: 21, category: "Casa", active: true, startMonth: "2026-10", endMonth: null },
    ]);
    prismaMock.variableExpense.findMany.mockResolvedValue([
      { amountCents: 70000, paymentMethod: "PIX", date: new Date("2026-10-10T12:00:00.000Z") },
      { amountCents: 15000, paymentMethod: "PIX", date: new Date("2026-10-15T12:00:00.000Z") },
    ]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([]);

    const data = await loadCycleDashboardData(reference, now);

    // Recebimento 20 → 20/10 ∈ janela; recebimento 5 → 05/11 ∈ janela.
    expect(data.fixedIncomeCents).toBe(978000);
    // Vencimento 21 → 21/10 ∈ janela; vencimento 9 → 09/11 ∈ janela.
    expect(data.fixedExpensesCents).toBe(160000);
    // Avulso de 10/10 fica fora do ciclo; o de 15/10 entra.
    expect(data.variableExpensesCents).toBe(15000);
    expect(data.variableIncomeCents).toBe(0);
    expect(data.monthlyIncomeCents).toBe(978000);
    expect(data.hasMovements).toBe(true);
    expect(data.periodDays).toBe(31);
    expect(data.elapsedDays).toBe(2);
    expect(data.series.totalExpensesCents).toBe(175000);
    expect(data.categoryBreakdown.totalCents).toBe(175000);
    expect(data.categoryBreakdown.monthKey).toBe("2026-10");
    expect(data.referenceDate).toBe(reference.asOf);

    const status = computeFinanceStatus(data);
    expect(status.consumedCents).toBe(175000);
    expect(status.daysElapsed).toBe(2);
    expect(status.daysInMonth).toBe(31);
  });

  it("conta a compra do cartão pela data e expõe a fatura antiga só na linha informativa", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p1",
        description: "Compra de outubro (ciclo anterior)",
        amountCents: 10000,
        purchaseDate: new Date("2026-10-01T12:00:00.000Z"),
        category: "Lazer",
        installmentsTotal: 1,
        card: { id: "c", name: "Itau", closingDay: 15, dueDay: 21 },
      },
      {
        id: "p2",
        description: "Compra do ciclo",
        amountCents: 40000,
        purchaseDate: new Date("2026-10-16T12:00:00.000Z"),
        category: "Lazer",
        installmentsTotal: 1,
        card: { id: "c", name: "Itau", closingDay: 15, dueDay: 21 },
      },
    ]);

    const data = await loadCycleDashboardData(reference, now);

    // Consumo do ciclo: só a compra de 16/10 (pela data).
    expect(data.cardExpensesCents).toBe(40000);
    expect(data.hasMovements).toBe(true);
    expect(data.series.totalExpensesCents).toBe(40000);
    // Fatura que vence 21/10 (compra de 01/10): linha informativa, fora do %.
    expect(data.invoicePaymentCents).toBe(10000);
  });

  it("expõe compromissos futuros e vencimentos do ciclo a partir do mês-base", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      {
        id: "aluguel",
        name: "Aluguel",
        amountCents: 150000,
        dueDay: 31,
        category: "Casa",
        active: true,
        startMonth: null,
        endMonth: "2026-12",
      },
    ]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p-antiga",
        description: "Compra do ciclo passado",
        amountCents: 10000,
        purchaseDate: new Date("2026-09-20T12:00:00.000Z"),
        category: null,
        installmentsTotal: 1,
        card: { id: "c", name: "Itau", closingDay: 15, dueDay: 21 },
      },
      {
        id: "p-parcelada",
        description: "Compra parcelada",
        amountCents: 40000,
        purchaseDate: new Date("2026-10-16T12:00:00.000Z"),
        category: null,
        installmentsTotal: 3,
        card: { id: "c", name: "Itau", closingDay: 15, dueDay: 21 },
      },
    ]);

    const data = await loadCycleDashboardData(reference, now);

    // Mês-base: fatura de novembro/2026 (ciclo começa no dia 15) → projeta
    // dezembro/2026, janeiro/2027 e fevereiro/2027.
    expect(data.futureCommitments?.map((month) => month.monthKey)).toEqual([
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
    expect(data.futureCommitments?.map((month) => month.totalCents)).toEqual([
      13333, 13333, 0,
    ]);
    expect(data.upcoming?.bills).toEqual([
      { name: "Fatura Itau", dueDate: "2026-10-21", amountCents: 10000 },
      { name: "Aluguel", dueDate: "2026-10-31", amountCents: 150000 },
    ]);
    expect(data.upcoming?.endingSoon).toEqual([
      { name: "Aluguel", endMonth: "2026-12" },
    ]);
  });

  it("consulta avulsos só na janela do ciclo, limitada a amanhã", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([]);

    await loadCycleDashboardData(reference, now);

    const [args] = prismaMock.variableExpense.findMany.mock.calls[0];
    expect(args.where.date.gte.toISOString()).toBe(
      "2026-10-15T03:00:00.000Z",
    );
    expect(args.where.date.lt.toISOString()).toBe(
      "2026-10-17T03:00:00.000Z",
    );
  });

  it("pré-visualiza ciclo futuro com rendas, fixas e compras da janela", async () => {
    const futureReference = resolveCycleReference("2026-11", now, 15);
    prismaMock.income.findMany.mockResolvedValue([
      { id: "i", amountCents: 528000, receiveDay: 5, active: true, startMonth: "2026-10", endMonth: null },
    ]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([
      { id: "f", amountCents: 135000, dueDay: 9, category: "Carro", active: true, startMonth: "2026-10", endMonth: null },
    ]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p",
        description: "Compra de novembro",
        amountCents: 20000,
        purchaseDate: new Date("2026-11-20T12:00:00.000Z"),
        category: null,
        installmentsTotal: 1,
        card: { id: "c", name: "Itau", closingDay: 15, dueDay: 21 },
      },
    ]);

    const data = await loadCycleDashboardData(futureReference, now);

    // Recebimento 5 → 05/12 ∈ janela; vencimento 9 → 09/12 ∈ janela.
    expect(data.monthlyIncomeCents).toBe(528000);
    expect(data.fixedExpensesCents).toBe(135000);
    expect(data.cardExpensesCents).toBe(20000);
    expect(data.series.elapsedDay).toBe(1);
    expect(data.elapsedDays).toBe(1);
  });

  it("regressão 'não fechou o mês anterior': obrigação vencida antes da janela fica fora", async () => {
    prismaMock.income.findMany.mockResolvedValue([]);
    prismaMock.fixedExpense.findMany.mockResolvedValue([]);
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
    prismaMock.variableIncome.findMany.mockResolvedValue([]);
    // Compra de 10/08 com fechamento 5 e vencimento 20: a fatura vence em
    // 20/09, antes do ciclo 15/10–14/11 — não pode reaparecer no ciclo novo.
    prismaMock.cardPurchase.findMany.mockResolvedValue([
      {
        id: "p-set",
        description: "Fatura antiga",
        amountCents: 100000,
        purchaseDate: new Date("2026-08-10T12:00:00.000Z"),
        category: null,
        installmentsTotal: 1,
        card: { id: "c", name: "Nubank", closingDay: 5, dueDay: 20 },
      },
    ]);

    const data = await loadCycleDashboardData(reference, now);

    expect(data.cardExpensesCents).toBe(0);
    expect(data.hasMovements).toBe(false);
    expect(data.series.totalExpensesCents).toBe(0);
  });
});

describe("cardPurchase — limite inferior de lookback (task #359)", () => {
  it("loadDashboardData consulta a partir de MAX_INSTALLMENTS_TOTAL + 1 meses antes do mês alvo", async () => {
    await loadDashboardData(referenceDate);

    const [args] = prismaMock.cardPurchase.findMany.mock.calls[0];
    // Outubro/2026 → lookback 2016-09 (120 + 1 meses antes), no fuso da família.
    expect(args.where.purchaseDate.gte.toISOString()).toBe(
      "2016-09-01T03:00:00.000Z",
    );
    expect(args.where.purchaseDate.lt.toISOString()).toBe(
      "2026-11-01T03:00:00.000Z",
    );
  });

  it("loadCycleMoney consulta a partir do lookback do mês de início do ciclo", async () => {
    const now = new Date("2026-10-16T15:00:00.000Z");
    const reference = resolveCycleReference(undefined, now, 15);

    await loadCycleDashboardData(reference, now);

    const [args] = prismaMock.cardPurchase.findMany.mock.calls[0];
    // Início do ciclo 15/10/2026 → lookback 2016-09; teto no próximo início.
    expect(args.where.purchaseDate.gte.toISOString()).toBe(
      "2016-09-01T03:00:00.000Z",
    );
    expect(args.where.purchaseDate.lt.toISOString()).toBe(
      "2026-11-15T03:00:00.000Z",
    );
  });
});

describe("loadOpenCycleExpenses — a pagar do ciclo (task #364)", () => {
  const now = new Date("2026-10-16T15:00:00.000Z");

  beforeEach(() => {
    prismaMock.appSettings.findUnique.mockResolvedValue({
      id: "singleton",
      cycleStartDay: 15,
      consumptionMode: "INCOME",
    });
    prismaMock.variableExpense.findMany.mockResolvedValue([]);
  });

  it("consulta só os não pagos na janela [início, próximoInício) do ciclo, sem filtro de método", async () => {
    await loadOpenCycleExpenses(now);

    const [args] = prismaMock.variableExpense.findMany.mock.calls[0];
    expect(args.where.paid).toBe(false);
    expect(args.where.date.gte.toISOString()).toBe("2026-10-15T03:00:00.000Z");
    expect(args.where.date.lt.toISOString()).toBe("2026-11-15T03:00:00.000Z");
    expect(args.where).not.toHaveProperty("paymentMethod");
  });

  it("soma e conta todos os retornos, inclusive no crédito", async () => {
    prismaMock.variableExpense.findMany.mockResolvedValue([
      {
        id: "pix",
        amountCents: 5000,
        date: new Date("2026-10-20T12:00:00.000Z"),
        paid: false,
        paymentMethod: "PIX",
      },
      {
        id: "credito",
        amountCents: 3000,
        date: new Date("2026-11-10T12:00:00.000Z"),
        paid: false,
        paymentMethod: "CREDIT",
      },
    ]);

    const summary = await loadOpenCycleExpenses(now);

    expect(summary).toEqual({ totalCents: 8000, count: 2 });
  });

  it("lista vazia devolve zero", async () => {
    const summary = await loadOpenCycleExpenses(now);

    expect(summary).toEqual({ totalCents: 0, count: 0 });
  });
});

describe("loadSavingsGoalHistory", () => {
  it("consulta os 12 meses fechados anteriores ao mês de now, em ordem ascendente", async () => {
    const now = new Date("2026-03-25T15:00:00.000Z");
    prismaMock.monthlySnapshot.findMany.mockResolvedValue([]);

    await loadSavingsGoalHistory(now, now);

    expect(captureClosedMonthsMock).toHaveBeenCalledTimes(1);
    const [args] = prismaMock.monthlySnapshot.findMany.mock.calls[0];
    expect(args.where.monthKey).toEqual({ gte: "2025-03", lt: "2026-03" });
    expect(args.orderBy).toEqual({ monthKey: "asc" });
    expect(args.take).toBe(12);
    expect(args.select).toEqual({
      monthKey: true,
      incomeCents: true,
      consumedCents: true,
    });
  });

  it("mapeia os snapshots para a função pura do histórico", async () => {
    const now = new Date("2026-03-25T15:00:00.000Z");
    prismaMock.monthlySnapshot.findMany.mockResolvedValue([
      { monthKey: "2025-12", incomeCents: 500000, consumedCents: 100000 },
      { monthKey: "2026-01", incomeCents: 500000, consumedCents: 450000 },
      { monthKey: "2026-02", incomeCents: 0, consumedCents: 0 },
    ]);

    const months = await loadSavingsGoalHistory(now, now);

    expect(months.map((month) => month.monthKey)).toEqual([
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
    expect(savingsGoalHistory(months, 100000)).toMatchObject({
      metCount: 1,
      evaluatedCount: 2,
    });
  });
});
