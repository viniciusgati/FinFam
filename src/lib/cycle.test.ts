import { describe, expect, it } from "vitest";
import {
  cycleAvailabilityLabel,
  cycleDayNumber,
  cycleEndCountdownLabel,
  cycleLengthDays,
  cycleRangeLabel,
  cycleStartCountdownLabel,
  cycleWindow,
  daysUntilCycleStart,
  cycleWindowForKey,
  dailyAllowanceCents,
  dailyAllowanceCard,
  dailyAllowanceScenarios,
  dailyCentsForBudget,
  dayInCycleWindow,
  elapsedCycleDays,
  remainingCycleDays,
  todaySpendableCents,
  usualDailySpendCents,
  type DailyAllowance,
} from "./cycle";

// Data de referência: 2026-03-25 12:00 em America/Sao_Paulo (UTC-3).
const NOW = new Date("2026-03-25T15:00:00.000Z");

// Início da janela futura 15/11–14/12 (prévia do dashboard).
const FUTURE_START = cycleWindowForKey("2026-11", 15).start;

function futureAllowance(input: {
  incomeCents: number;
  obligationsCents: number;
  variableSpentCents: number;
}) {
  return dailyAllowanceCents({
    ...input,
    cycleStartDay: 15,
    now: FUTURE_START,
  });
}

describe("cycleWindow", () => {
  it("cycleStartDay = 1 usa o mês calendário", () => {
    const window = cycleWindow(NOW, 1);
    expect(window.cycleKey).toBe("2026-03");
    expect(window.start.toISOString()).toBe("2026-03-01T03:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-03-31T03:00:00.000Z");
    expect(window.nextStart.toISOString()).toBe("2026-04-01T03:00:00.000Z");
  });

  it("cycleStartDay = 20 vai do dia 20 ao 19 do mês seguinte", () => {
    const window = cycleWindow(NOW, 20);
    expect(window.cycleKey).toBe("2026-03");
    expect(window.start.toISOString()).toBe("2026-03-20T03:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-04-19T03:00:00.000Z");
    expect(window.nextStart.toISOString()).toBe("2026-04-20T03:00:00.000Z");
  });

  it("antes do dia de início, o ciclo começou no mês anterior", () => {
    const before = new Date("2026-03-05T15:00:00.000Z");
    const window = cycleWindow(before, 20);
    expect(window.cycleKey).toBe("2026-02");
    expect(window.start.toISOString()).toBe("2026-02-20T03:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-03-19T03:00:00.000Z");
  });

  it("atravessa a virada do ano", () => {
    const january = new Date("2026-01-05T15:00:00.000Z");
    const window = cycleWindow(january, 20);
    expect(window.cycleKey).toBe("2025-12");
    expect(window.start.toISOString()).toBe("2025-12-20T03:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-01-19T03:00:00.000Z");
  });
});

describe("remainingCycleDays", () => {
  it("cycleStartDay = 1 e 2026-03-25 → 7 dias (contando hoje)", () => {
    expect(remainingCycleDays(NOW, 1)).toBe(7);
  });

  it("cycleStartDay = 20 e 2026-03-25 → 26 dias", () => {
    expect(remainingCycleDays(NOW, 20)).toBe(26);
  });

  it("no último dia do ciclo retorna 1", () => {
    const lastDay = new Date("2026-03-31T15:00:00.000Z");
    expect(remainingCycleDays(lastDay, 1)).toBe(1);
  });
});

describe("elapsedCycleDays", () => {
  it("cycleStartDay = 20 e 2026-03-25 → 6 dias (contando hoje)", () => {
    expect(elapsedCycleDays(NOW, 20)).toBe(6);
  });

  it("cycleStartDay = 1 e 2026-03-25 → 25 dias", () => {
    expect(elapsedCycleDays(NOW, 1)).toBe(25);
  });

  it("no primeiro dia do ciclo retorna 1", () => {
    const firstDay = new Date("2026-03-20T15:00:00.000Z");
    expect(elapsedCycleDays(firstDay, 20)).toBe(1);
  });
});

describe("usualDailySpendCents", () => {
  it("soma avulsos e fatura do mês e divide pelos dias decorridos", () => {
    expect(
      usualDailySpendCents({
        variableSpentCents: 24000,
        cardExpensesCents: 600000,
        elapsedDays: 25,
      }),
    ).toBe(24960);
  });

  it("sem consumo medido retorna null", () => {
    expect(
      usualDailySpendCents({
        variableSpentCents: 0,
        cardExpensesCents: 0,
        elapsedDays: 10,
      }),
    ).toBeNull();
  });

  it("sem dias decorridos retorna null", () => {
    expect(
      usualDailySpendCents({
        variableSpentCents: 1000,
        cardExpensesCents: 1000,
        elapsedDays: 0,
      }),
    ).toBeNull();
  });

  it("ignora valores negativos", () => {
    expect(
      usualDailySpendCents({
        variableSpentCents: -100,
        cardExpensesCents: 10000,
        elapsedDays: 10,
      }),
    ).toBe(1000);
  });
});

describe("dailyCentsForBudget", () => {
  it("arredonda a divisão para centavos", () => {
    expect(dailyCentsForBudget(325000, 26)).toBe(12500);
  });

  it("orçamento negativo (ciclo estourado) vira diária negativa", () => {
    expect(dailyCentsForBudget(-500, 10)).toBe(-50);
    expect(dailyCentsForBudget(0, 10)).toBe(0);
  });

  it("remainingDays = 0 não divide por zero: devolve o restante disponível", () => {
    expect(dailyCentsForBudget(5000, 0)).toBe(5000);
  });
});

describe("todaySpendableCents", () => {
  it("preserva a diária para os dias restantes", () => {
    expect(
      todaySpendableCents({
        freeBudgetCents: 325000,
        dailyCents: 12500,
        remainingDays: 26,
      }),
    ).toBe(12500);
  });

  it("no último dia todo o orçamento livre pode ser gasto hoje", () => {
    expect(
      todaySpendableCents({
        freeBudgetCents: 5000,
        dailyCents: 5000,
        remainingDays: 1,
      }),
    ).toBe(5000);
    expect(
      todaySpendableCents({
        freeBudgetCents: 5000,
        dailyCents: 5000,
        remainingDays: 0,
      }),
    ).toBe(5000);
  });

  it("orçamento esgotado ou diária negativa devolve 0", () => {
    expect(
      todaySpendableCents({
        freeBudgetCents: 0,
        dailyCents: 0,
        remainingDays: 10,
      }),
    ).toBe(0);
    expect(
      todaySpendableCents({
        freeBudgetCents: 0,
        dailyCents: -1250,
        remainingDays: 8,
      }),
    ).toBe(0);
  });

  it("ritmo já comprometido fica no piso 0, nunca negativo", () => {
    const today = todaySpendableCents({
      freeBudgetCents: 200000,
      dailyCents: 10000,
      remainingDays: 26,
    });

    expect(today).toBe(0);
  });
});

describe("dailyAllowanceCents", () => {
  it("R$ 3.250,00 livres com 26 dias restantes → R$ 125,00/dia", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 500000,
      obligationsCents: 100000,
      variableSpentCents: 75000,
      cycleStartDay: 20,
      now: NOW,
    });

    expect(allowance.freeBudgetCents).toBe(325000);
    expect(allowance.remainingDays).toBe(26);
    expect(allowance.variableSpentCents).toBe(75000);
    expect(allowance.elapsedDays).toBe(6);
    expect(allowance.dailyCents).toBe(12500);
    expect(allowance.hasData).toBe(true);
  });

  it("prévia de ciclo futuro conta a janela inteira como dias restantes", () => {
    const allowance = futureAllowance({
      incomeCents: 528000,
      obligationsCents: 135000,
      variableSpentCents: 20000,
    });

    expect(allowance.window.cycleKey).toBe("2026-11");
    expect(allowance.freeBudgetCents).toBe(373000);
    expect(allowance.remainingDays).toBe(30);
    expect(allowance.elapsedDays).toBe(1);
    expect(allowance.dailyCents).toBe(12433);
    expect(allowance.hasData).toBe(true);
  });

  it("prévia futura com orçamento esgotado zera a diária", () => {
    const allowance = futureAllowance({
      incomeCents: 100000,
      obligationsCents: 80000,
      variableSpentCents: 20000,
    });

    expect(allowance.freeBudgetCents).toBe(0);
    expect(allowance.dailyCents).toBe(0);
    expect(allowance.remainingDays).toBe(30);
  });

  it("prévia futura com orçamento estourado tem diária negativa", () => {
    const allowance = futureAllowance({
      incomeCents: 100000,
      obligationsCents: 115000,
      variableSpentCents: 0,
    });

    expect(allowance.freeBudgetCents).toBe(0);
    expect(allowance.dailyCents).toBe(-500);
    expect(allowance.remainingDays).toBe(30);
  });

  it("ciclo estourado: orçamento livre 0 e diária negativa (excesso/dia)", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 100000,
      obligationsCents: 100000,
      variableSpentCents: 50000,
      cycleStartDay: 1,
      now: NOW,
    });

    expect(allowance.freeBudgetCents).toBe(0);
    expect(allowance.dailyCents).toBe(-7143);
    expect(allowance.hasData).toBe(true);
  });

  it("sem renda nem obrigações marca hasData = false", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 0,
      obligationsCents: 0,
      variableSpentCents: 0,
      cycleStartDay: 1,
      now: NOW,
    });

    expect(allowance.hasData).toBe(false);
  });

  it("renda 10.000, obrigações 5.000 e avulso 200 (52% consumido) → diária > 0", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 1000000,
      obligationsCents: 500000,
      variableSpentCents: 20000,
      cycleStartDay: 1,
      now: NOW,
    });

    expect(allowance.freeBudgetCents).toBe(480000);
    expect(allowance.dailyCents).toBeGreaterThan(0);
  });

  it("abaixo do ritmo a efetiva fica na planejada (o valor não sobe)", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 500000,
      obligationsCents: 100000,
      variableSpentCents: 0,
      cycleStartDay: 20,
      now: NOW,
    });

    // Janela 20/03–19/04 (31 dias), 26 restantes.
    expect(allowance.plannedDailyCents).toBe(12903);
    expect(allowance.dailyCents).toBe(15385);
    expect(allowance.effectiveDailyCents).toBe(12903);
  });

  it("acima do ritmo a efetiva cai para a diária dinâmica", () => {
    // Planejada 12.903 × 6 dias decorridos = 77.418; 80.000 já passou.
    const allowance = dailyAllowanceCents({
      incomeCents: 500000,
      obligationsCents: 100000,
      variableSpentCents: 80000,
      cycleStartDay: 20,
      now: NOW,
    });

    expect(allowance.plannedDailyCents).toBe(12903);
    expect(allowance.dailyCents).toBe(12308);
    expect(allowance.effectiveDailyCents).toBe(12308);
  });

  it("bem acima do ritmo a efetiva acompanha a diária menor", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 500000,
      obligationsCents: 100000,
      variableSpentCents: 200000,
      cycleStartDay: 20,
      now: NOW,
    });

    expect(allowance.plannedDailyCents).toBe(12903);
    expect(allowance.dailyCents).toBe(7692);
    expect(allowance.effectiveDailyCents).toBe(7692);
  });

  it("no ritmo a efetiva permanece na planejada, incluindo o gasto de hoje", () => {
    // Mesma referência do dashboard: planejada × 6 dias decorridos (hoje conta).
    const expectedIncludingToday = 12903 * 6;
    const allowance = dailyAllowanceCents({
      incomeCents: 500000,
      obligationsCents: 100000,
      variableSpentCents: expectedIncludingToday,
      cycleStartDay: 20,
      now: NOW,
    });

    expect(allowance.plannedDailyCents).toBe(12903);
    // A dinâmica cai (o dia de hoje já foi gasto), mas o valor principal segura
    // a planejada enquanto o consumo está dentro do ritmo.
    expect(allowance.dailyCents).toBe(12407);
    expect(allowance.effectiveDailyCents).toBe(12903);
  });

  it("ciclo estourado mantém a efetiva negativa", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 100000,
      obligationsCents: 100000,
      variableSpentCents: 50000,
      cycleStartDay: 1,
      now: NOW,
    });

    expect(allowance.plannedDailyCents).toBe(0);
    expect(allowance.dailyCents).toBe(-7143);
    expect(allowance.effectiveDailyCents).toBe(-7143);
  });

  it("prévia futura calcula a planejada pela janela inteira", () => {
    const allowance = futureAllowance({
      incomeCents: 528000,
      obligationsCents: 135000,
      variableSpentCents: 20000,
    });

    // Janela 15/11–14/12 (30 dias): planejada 393.000 / 30.
    expect(allowance.plannedDailyCents).toBe(13100);
    expect(allowance.dailyCents).toBe(12433);
    expect(allowance.effectiveDailyCents).toBe(12433);
  });

  it("último dia limita a efetiva ao planejado e libera o livre inteiro hoje", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 500000,
      obligationsCents: 100000,
      variableSpentCents: 0,
      cycleStartDay: 26,
      now: NOW,
    });

    expect(allowance.remainingDays).toBe(1);
    // A diária dinâmica vira o orçamento livre inteiro no último dia…
    expect(allowance.dailyCents).toBe(allowance.freeBudgetCents);
    // …mas o valor principal nunca passa do planejado.
    expect(allowance.effectiveDailyCents).toBe(allowance.plannedDailyCents);
    expect(
      todaySpendableCents({
        freeBudgetCents: allowance.freeBudgetCents,
        dailyCents: allowance.dailyCents,
        remainingDays: allowance.remainingDays,
      }),
    ).toBe(allowance.freeBudgetCents);
  });

  it("sem dados zera planejada e efetiva", () => {
    const allowance = dailyAllowanceCents({
      incomeCents: 0,
      obligationsCents: 0,
      variableSpentCents: 0,
      cycleStartDay: 1,
      now: NOW,
    });

    expect(allowance.hasData).toBe(false);
    expect(allowance.plannedDailyCents).toBe(0);
    expect(allowance.effectiveDailyCents).toBe(0);
  });
});

describe("dailyAllowanceScenarios", () => {
  // cycleStartDay = 14 e NOW = 25/03 ⇒ janela 14/03–13/04, 20 dias restantes.
  const BASE = {
    incomeCents: 600000,
    fixedExpensesCents: 300000,
    variableSpentCents: 0,
    cycleStartDay: 14,
    now: NOW,
  };

  function normalize(value: string): string {
    return value.replace(/\u00a0/g, " ");
  }

  it("calcula a diária com e sem a meta nos mesmos dias restantes", () => {
    const scenarios = dailyAllowanceScenarios({
      ...BASE,
      savingsGoalCents: 100000,
    });

    expect(scenarios.goalCents).toBe(100000);
    expect(scenarios.withoutGoal.remainingDays).toBe(20);
    expect(scenarios.withGoal.remainingDays).toBe(20);
    expect(scenarios.withGoal.dailyCents).toBe(10000);
    expect(scenarios.withoutGoal.dailyCents).toBe(15000);
    // A efetiva (planejada × dinâmica) nunca aumenta com a meta reservada.
    expect(scenarios.withGoal.effectiveDailyCents).toBeLessThanOrEqual(
      scenarios.withoutGoal.effectiveDailyCents,
    );
  });

  it("expõe os textos exatos com meta e sem meta no card", () => {
    const scenarios = dailyAllowanceScenarios({
      ...BASE,
      savingsGoalCents: 100000,
    });
    const card = dailyAllowanceCard(scenarios.withGoal, {
      withoutGoal: scenarios.withoutGoal,
    });

    expect(normalize(card.label)).toBe("R$ 64,52 por dia");
    expect(normalize(card.semGoalLabel)).toBe("Sem a meta: R$ 96,77 por dia");
    expect(normalize(card.todayLabel)).toBe("Hoje com a meta: R$ 100,00");
    expect(normalize(card.todayWithoutGoalLabel)).toBe(
      "Hoje sem a meta: R$ 150,00",
    );
    // A diária com meta nunca é maior que a sem meta.
    expect(scenarios.withGoal.dailyCents).toBeLessThanOrEqual(
      scenarios.withoutGoal.dailyCents,
    );
  });

  it("sem meta mantém os textos atuais e não cria comparativo", () => {
    for (const savingsGoalCents of [null, 0]) {
      const scenarios = dailyAllowanceScenarios({
        ...BASE,
        savingsGoalCents,
      });

      expect(scenarios.goalCents).toBeNull();
      expect(scenarios.withGoal).toEqual(scenarios.withoutGoal);

      const card = dailyAllowanceCard(scenarios.withGoal);
      expect(normalize(card.label)).toBe("R$ 96,77 por dia");
      expect(normalize(card.todayLabel)).toBe(
        "Hoje você pode gastar R$ 150,00",
      );
      expect(card.semGoalLabel).toBe("");
      expect(card.todayWithoutGoalLabel).toBe("");
      expect(card.ariaLabel).not.toContain("Sem a meta");
    }
  });

  it("deriva no-data dos dados-base, mesmo com meta configurada", () => {
    const scenarios = dailyAllowanceScenarios({
      incomeCents: 0,
      fixedExpensesCents: 0,
      savingsGoalCents: 100000,
      variableSpentCents: 0,
      cycleStartDay: 14,
      now: NOW,
    });

    expect(scenarios.withGoal.hasData).toBe(false);
    expect(scenarios.withoutGoal.hasData).toBe(false);

    const card = dailyAllowanceCard(scenarios.withGoal, {
      withoutGoal: scenarios.withoutGoal,
    });
    expect(card.state).toBe("no-data");
    expect(card.semGoalLabel).toBe("");
    expect(card.todayWithoutGoalLabel).toBe("");
    expect(Number.isFinite(card.dailyCents)).toBe(true);
  });

  it("mantém over-budget, exhausted e last-day corretos nos dois cenários", () => {
    const cases = [
      {
        label: "over-budget",
        incomeCents: 300000,
        fixedExpensesCents: 300000,
        savingsGoalCents: 100000,
        expectedWithGoal: "over-budget",
        expectedWithoutGoal: "exhausted",
      },
      {
        label: "exhausted",
        incomeCents: 300000,
        fixedExpensesCents: 200000,
        savingsGoalCents: 100000,
        expectedWithGoal: "exhausted",
        expectedWithoutGoal: "ready",
      },
      {
        label: "last-day",
        incomeCents: 600000,
        fixedExpensesCents: 300000,
        savingsGoalCents: 100000,
        cycleStartDay: 26,
        expectedWithGoal: "last-day",
        expectedWithoutGoal: "last-day",
      },
    ] as const;

    for (const testCase of cases) {
      const scenarios = dailyAllowanceScenarios({
        incomeCents: testCase.incomeCents,
        fixedExpensesCents: testCase.fixedExpensesCents,
        savingsGoalCents: testCase.savingsGoalCents,
        variableSpentCents: 0,
        cycleStartDay:
          "cycleStartDay" in testCase ? testCase.cycleStartDay : BASE.cycleStartDay,
        now: NOW,
      });

      const withGoalCard = dailyAllowanceCard(scenarios.withGoal, {
        withoutGoal: scenarios.withoutGoal,
      });
      const withoutGoalCard = dailyAllowanceCard(scenarios.withoutGoal);

      expect(withGoalCard.state, testCase.label).toBe(testCase.expectedWithGoal);
      expect(withoutGoalCard.state, testCase.label).toBe(
        testCase.expectedWithoutGoal,
      );
      expect(Number.isFinite(withGoalCard.dailyCents)).toBe(true);
      expect(Number.isFinite(withoutGoalCard.dailyCents)).toBe(true);
      expect(Number.isNaN(withGoalCard.todayCents)).toBe(false);
      expect(Number.isNaN(withoutGoalCard.todayCents)).toBe(false);
    }
  });
});

describe("dailyAllowanceCard", () => {
  function allowance(overrides: Partial<DailyAllowance>): DailyAllowance {
    const base = {
      dailyCents: 0,
      freeBudgetCents: 0,
      remainingDays: 10,
      variableSpentCents: 0,
      elapsedDays: 0,
      hasData: true,
      window: cycleWindow(NOW, 1),
      ...overrides,
    };
    return {
      ...base,
      plannedDailyCents: overrides.plannedDailyCents ?? base.dailyCents,
      effectiveDailyCents: overrides.effectiveDailyCents ?? base.dailyCents,
    };
  }

  it("mostra o valor em R$ por dia e os dias restantes", () => {
    const card = dailyAllowanceCard(
      allowance({
        dailyCents: 12500,
        freeBudgetCents: 325000,
        remainingDays: 26,
      }),
    );

    expect(card.state).toBe("ready");
    expect(card.label.replace(/\u00a0/g, " ")).toBe("R$ 125,00 por dia");
    expect(card.detail).toBe("26 dias restantes no ciclo");
  });

  it("usa a diária efetiva no valor principal e a dinâmica no valor de hoje", () => {
    const card = dailyAllowanceCard(
      allowance({
        plannedDailyCents: 10000,
        dailyCents: 15000,
        effectiveDailyCents: 10000,
        freeBudgetCents: 300000,
        remainingDays: 20,
      }),
    );

    expect(card.state).toBe("ready");
    // O valor principal é o planejado (não sobe quando a família economiza).
    expect(card.dailyCents).toBe(10000);
    expect(card.label.replace(/\u00a0/g, " ")).toBe("R$ 100,00 por dia");
    // O parêntese de hoje continua saindo da diária dinâmica.
    expect(card.todayCents).toBe(15000);
    expect(card.todayLabel.replace(/\u00a0/g, " ")).toBe(
      "Hoje você pode gastar R$ 150,00",
    );
  });

  it("expõe quanto ainda pode gastar hoje por padrão", () => {
    const card = dailyAllowanceCard(
      allowance({
        dailyCents: 12500,
        freeBudgetCents: 325000,
        remainingDays: 26,
      }),
    );

    expect(card.todayCents).toBe(12500);
    expect(card.todayLabel.replace(/\u00a0/g, " ")).toBe(
      "Hoje você pode gastar R$ 125,00",
    );
    expect(card.ariaLabel.replace(/\u00a0/g, " ")).toContain(
      "Hoje você pode gastar R$ 125,00.",
    );
  });

  it("esgotado e estourado mostram hoje como R$ 0,00", () => {
    const exhausted = dailyAllowanceCard(
      allowance({ freeBudgetCents: 0, remainingDays: 10 }),
    );
    expect(exhausted.todayCents).toBe(0);
    expect(exhausted.todayLabel.replace(/\u00a0/g, " ")).toBe(
      "Hoje você pode gastar R$ 0,00",
    );

    const over = dailyAllowanceCard(
      allowance({ dailyCents: -1250, freeBudgetCents: 0, remainingDays: 8 }),
    );
    expect(over.todayCents).toBe(0);
    expect(over.todayLabel.replace(/\u00a0/g, " ")).toBe(
      "Hoje você pode gastar R$ 0,00",
    );
  });

  it("no último dia todo o saldo livre pode ser gasto hoje", () => {
    const card = dailyAllowanceCard(
      allowance({ dailyCents: 5000, freeBudgetCents: 5000, remainingDays: 0 }),
    );

    expect(card.state).toBe("last-day");
    expect(card.todayCents).toBe(5000);
    expect(card.todayLabel.replace(/\u00a0/g, " ")).toBe(
      "Hoje você pode gastar R$ 50,00",
    );
  });

  it("sem dados ou com showToday falso não exibe a linha de hoje", () => {
    const noData = dailyAllowanceCard(allowance({ hasData: false }));
    expect(noData.todayCents).toBe(0);
    expect(noData.todayLabel).toBe("");
    expect(noData.ariaLabel).not.toContain("Hoje");

    const preview = dailyAllowanceCard(
      allowance({
        dailyCents: 12500,
        freeBudgetCents: 325000,
        remainingDays: 26,
      }),
      { showToday: false },
    );
    expect(preview.todayCents).toBe(0);
    expect(preview.todayLabel).toBe("");
    expect(preview.ariaLabel).not.toContain("Hoje");
  });

  it("prévia futura exibe diária, dias restantes, janela e saldo livre", () => {
    const card = dailyAllowanceCard(
      futureAllowance({
        incomeCents: 528000,
        obligationsCents: 135000,
        variableSpentCents: 20000,
      }),
    );

    expect(card.state).toBe("ready");
    expect(card.label.replace(/\u00a0/g, " ")).toBe("R$ 124,33 por dia");
    expect(card.detail).toBe("30 dias restantes no ciclo");
    expect(card.periodLabel).toBe("Ciclo financeiro · início dia 15");
    expect(card.freeBudgetLabel.replace(/\u00a0/g, " ")).toBe(
      "Ainda tem R$ 3.730,00 até o fim do ciclo",
    );
  });

  it("prévia futura esgotada não mostra a linha de saldo livre", () => {
    const card = dailyAllowanceCard(
      futureAllowance({
        incomeCents: 100000,
        obligationsCents: 80000,
        variableSpentCents: 20000,
      }),
    );

    expect(card.state).toBe("exhausted");
    expect(card.label.replace(/\u00a0/g, " ")).toBe("R$ 0,00 por dia");
    expect(card.detail).toBe("Orçamento do ciclo esgotado");
    expect(card.freeBudgetLabel).toBe("");
  });

  it("prévia futura estourada mostra a diária negativa", () => {
    const card = dailyAllowanceCard(
      futureAllowance({
        incomeCents: 100000,
        obligationsCents: 115000,
        variableSpentCents: 0,
      }),
    );

    expect(card.state).toBe("over-budget");
    expect(card.label.replace(/\u00a0/g, " ")).toBe("-R$ 5,00 por dia");
    expect(card.detail).toBe("Orçamento do ciclo estourado");
    expect(card.freeBudgetLabel).toBe("");
  });

  it("expõe a janela do ciclo a partir do dia de início", () => {
    const card = dailyAllowanceCard(
      allowance({ window: cycleWindow(NOW, 20) }),
    );

    expect(card.periodLabel).toBe("Ciclo financeiro · início dia 20");
  });

  it("quando o ciclo coincide com o mês, explica no rótulo do período", () => {
    const card = dailyAllowanceCard(allowance({ window: cycleWindow(NOW, 1) }));

    expect(card.periodLabel).toBe(
      "Ciclo financeiro · início dia 1 (coincide com o mês)",
    );
  });

  it("exibe o saldo restante do ciclo em R$ quando há dados", () => {
    const card = dailyAllowanceCard(
      allowance({
        dailyCents: 12500,
        freeBudgetCents: 325000,
        remainingDays: 26,
        window: cycleWindow(NOW, 20),
      }),
    );

    expect(card.freeBudgetLabel.replace(/\u00a0/g, " ")).toBe(
      "Ainda tem R$ 3.250,00 até o fim do ciclo",
    );
  });

  it("não exibe saldo sem dados nem com orçamento livre zerado", () => {
    const noData = dailyAllowanceCard(allowance({ hasData: false }));
    expect(noData.freeBudgetLabel).toBe("");

    const exhausted = dailyAllowanceCard(
      allowance({ freeBudgetCents: 0, remainingDays: 10 }),
    );
    expect(exhausted.freeBudgetLabel).toBe("");

    const over = dailyAllowanceCard(
      allowance({ dailyCents: -1250, freeBudgetCents: 0, remainingDays: 8 }),
    );
    expect(over.freeBudgetLabel).toBe("");
  });

  it("orçamento esgotado mostra R$ 0,00 por dia", () => {
    const card = dailyAllowanceCard(
      allowance({ freeBudgetCents: 0, remainingDays: 10 }),
    );

    expect(card.state).toBe("exhausted");
    expect(card.label.replace(/\u00a0/g, " ")).toBe("R$ 0,00 por dia");
    expect(card.detail).toBe("Orçamento do ciclo esgotado");
  });

  it("remainingDays = 0 mostra Último dia do ciclo com o restante disponível", () => {
    const card = dailyAllowanceCard(
      allowance({ dailyCents: 5000, freeBudgetCents: 5000, remainingDays: 0 }),
    );

    expect(card.state).toBe("last-day");
    expect(card.label.replace(/\u00a0/g, " ")).toBe("R$ 50,00 por dia");
    expect(card.detail).toBe("Último dia do ciclo");
  });

  it("sem dados do ciclo mostra Sem dados do ciclo", () => {
    const card = dailyAllowanceCard(allowance({ hasData: false }));

    expect(card.state).toBe("no-data");
    expect(card.label).toBe("Sem dados do ciclo");
  });

  it("ciclo estourado mostra a diária negativa", () => {
    const card = dailyAllowanceCard(
      allowance({ dailyCents: -1250, freeBudgetCents: 0, remainingDays: 8 }),
    );

    expect(card.state).toBe("over-budget");
    expect(card.label.replace(/\u00a0/g, " ")).toBe("-R$ 12,50 por dia");
    expect(card.detail).toBe("Orçamento do ciclo estourado");
  });
});

describe("cycleEndCountdownLabel", () => {
  it("dia 08 com o ciclo fechando no dia 15 → 8 dias (contando hoje)", () => {
    expect(cycleEndCountdownLabel(8)).toBe("8 dias para o fim do ciclo");
  });

  it("no último dia do ciclo", () => {
    expect(cycleEndCountdownLabel(1)).toBe("Hoje é o último dia do ciclo");
  });

  it("ciclo encerrado", () => {
    expect(cycleEndCountdownLabel(0)).toBe("Ciclo encerrado");
  });
});

describe("cycleAvailabilityLabel", () => {
  function allowance(overrides: Partial<DailyAllowance>): DailyAllowance {
    const base = {
      dailyCents: 0,
      freeBudgetCents: 0,
      remainingDays: 7,
      variableSpentCents: 0,
      elapsedDays: 24,
      hasData: true,
      window: cycleWindow(NOW, 15),
      ...overrides,
    };
    return {
      ...base,
      plannedDailyCents: overrides.plannedDailyCents ?? base.dailyCents,
      effectiveDailyCents: overrides.effectiveDailyCents ?? base.dailyCents,
    };
  }

  it("usa a diária efetiva no texto por dia", () => {
    const label = cycleAvailabilityLabel(
      allowance({
        plannedDailyCents: 10000,
        dailyCents: 15000,
        effectiveDailyCents: 10000,
        freeBudgetCents: 300000,
      }),
    );

    expect(label.replace(/\u00a0/g, " ")).toBe(
      "Disponível no ciclo: R$ 3.000,00 · diária efetiva de R$ 100,00",
    );
  });

  it("repete o disponível e a diária do ciclo (iguais ao card de diária)", () => {
    const label = cycleAvailabilityLabel(
      allowance({
        dailyCents: 32269,
        freeBudgetCents: 225885,
        remainingDays: 7,
      }),
    );

    expect(label.replace(/\u00a0/g, " ")).toBe(
      "Disponível no ciclo: R$ 2.258,85 · diária efetiva de R$ 322,69",
    );
  });

  it("ciclo estourado mostra a diária negativa", () => {
    const label = cycleAvailabilityLabel(
      allowance({ dailyCents: -1250, freeBudgetCents: 0 }),
    );

    expect(label.replace(/\u00a0/g, " ")).toBe(
      "Ciclo estourado: -R$ 12,50/dia até o fim do ciclo.",
    );
  });

  it("sem dados do ciclo", () => {
    expect(cycleAvailabilityLabel(allowance({ hasData: false }))).toBe(
      "Sem dados do ciclo.",
    );
  });
});

describe("janela do ciclo por chave e ocorrências de vencimento", () => {
  it("cycleWindowForKey devolve a mesma janela que cycleWindow", () => {
    const byKey = cycleWindowForKey("2026-10", 15);
    const byDate = cycleWindow(new Date("2026-10-16T15:00:00.000Z"), 15);

    expect(byKey).toEqual(byDate);
  });

  it("dayInCycleWindow acha a ocorrência do dia dentro da janela", () => {
    const cycle = cycleWindowForKey("2026-10", 15);

    expect(dayInCycleWindow(cycle, 20)?.toISOString()).toBe(
      "2026-10-20T03:00:00.000Z",
    );
    expect(dayInCycleWindow(cycle, 5)?.toISOString()).toBe(
      "2026-11-05T03:00:00.000Z",
    );
    expect(dayInCycleWindow(cycle, 15)?.toISOString()).toBe(
      "2026-10-15T03:00:00.000Z",
    );
    expect(dayInCycleWindow(cycle, 14)?.toISOString()).toBe(
      "2026-11-14T03:00:00.000Z",
    );
  });

  it("limita o dia ao tamanho do mês (31 em setembro vence no dia 30)", () => {
    const cycle = cycleWindowForKey("2026-09", 15);

    expect(dayInCycleWindow(cycle, 31)?.toISOString()).toBe(
      "2026-09-30T03:00:00.000Z",
    );
  });

  it("cycleDayNumber conta a partir de 1 e devolve 0 antes do início", () => {
    const cycle = cycleWindowForKey("2026-10", 15);

    expect(cycleDayNumber(new Date("2026-10-15T15:00:00.000Z"), cycle)).toBe(1);
    expect(cycleDayNumber(new Date("2026-10-16T15:00:00.000Z"), cycle)).toBe(2);
    expect(cycleDayNumber(new Date("2026-11-14T15:00:00.000Z"), cycle)).toBe(
      31,
    );
    expect(cycleDayNumber(new Date("2026-10-14T15:00:00.000Z"), cycle)).toBe(0);
  });

  it("cycleLengthDays devolve o tamanho da janela (28–31)", () => {
    expect(cycleLengthDays(cycleWindowForKey("2026-10", 15))).toBe(31);
    expect(cycleLengthDays(cycleWindowForKey("2026-09", 15))).toBe(30);
    expect(cycleLengthDays(cycleWindowForKey("2026-02", 15))).toBe(28);
    expect(cycleLengthDays(cycleWindowForKey("2026-02", 1))).toBe(28);
  });

  it("cycleRangeLabel mostra o intervalo da janela sem o ano", () => {
    expect(cycleRangeLabel(cycleWindowForKey("2026-09", 15))).toBe(
      "15/09 a 14/10",
    );
    expect(cycleRangeLabel(cycleWindowForKey("2026-10", 15))).toBe(
      "15/10 a 14/11",
    );
    expect(cycleRangeLabel(cycleWindowForKey("2026-02", 1))).toBe(
      "01/02 a 28/02",
    );
  });
});

describe("pré-visualização de ciclo futuro", () => {
  it("daysUntilCycleStart conta os dias até o início e zera depois", () => {
    const cycle = cycleWindowForKey("2026-11", 15); // 15/11–14/12

    expect(
      daysUntilCycleStart(cycle, new Date("2026-10-16T15:00:00.000Z")),
    ).toBe(30);
    expect(
      daysUntilCycleStart(cycle, new Date("2026-11-15T15:00:00.000Z")),
    ).toBe(0);
    expect(
      daysUntilCycleStart(cycle, new Date("2026-12-01T15:00:00.000Z")),
    ).toBe(0);
  });

  it("cycleStartCountdownLabel escreve os textos exatos", () => {
    expect(cycleStartCountdownLabel(30)).toBe("O ciclo começa em 30 dias");
    expect(cycleStartCountdownLabel(2)).toBe("O ciclo começa em 2 dias");
    expect(cycleStartCountdownLabel(1)).toBe("O ciclo começa amanhã");
    expect(cycleStartCountdownLabel(0)).toBe("O ciclo começa hoje");
    expect(cycleStartCountdownLabel(-3)).toBe("O ciclo começa hoje");
  });
});
