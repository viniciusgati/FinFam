import { describe, expect, it } from "vitest";
import { cycleWindow, type DailyAllowance } from "./cycle";
import {
  buildDailyAllowanceStats,
  buildMonthSpendStats,
  type MonthSpendStat,
} from "./month-spend";

/** Normaliza o espaço não separável do `formatCents` antes de comparar. */
function plain(stat: MonthSpendStat): MonthSpendStat {
  return { ...stat, value: stat.value.replace(/\u00a0/g, " ") };
}

/** Normaliza valor e detalhe (ambos podem conter R$ com espaço não separável). */
function plainAll(stat: MonthSpendStat): MonthSpendStat {
  return {
    ...stat,
    value: stat.value.replace(/\u00a0/g, " "),
    detail: stat.detail?.replace(/\u00a0/g, " ") ?? null,
  };
}

const NOW = new Date("2026-03-25T15:00:00.000Z");

function allowance(overrides: Partial<DailyAllowance> = {}): DailyAllowance {
  const base: DailyAllowance = {
    dailyCents: 0,
    plannedDailyCents: 0,
    effectiveDailyCents: 0,
    freeBudgetCents: 0,
    remainingDays: 10,
    variableSpentCents: 0,
    elapsedDays: 0,
    hasData: true,
    window: cycleWindow(NOW, 1),
  };
  return { ...base, ...overrides };
}

describe("buildMonthSpendStats", () => {
  it("decompõe o percentual em renda, consumo, sobra e projeção", () => {
    const stats = buildMonthSpendStats({
      incomeCents: 500000,
      consumedCents: 440000,
      projectedCents: 480000,
      consumedPercent: 88,
    }).map(plain);

    expect(stats).toEqual([
      {
        key: "income",
        label: "Renda do ciclo",
        value: "R$ 5.000,00",
        detail: null,
      },
      {
        key: "consumed",
        label: "Já consumido",
        value: "R$ 4.400,00",
        detail: "88% da renda",
      },
      {
        key: "available",
        label: "Ainda disponível",
        value: "R$ 600,00",
        detail: null,
      },
      {
        key: "projection",
        label: "Projeção até o fim do ciclo",
        value: "R$ 4.800,00",
        detail: null,
      },
    ]);
  });

  it("nomeia o estouro e exibe o excedente como valor positivo", () => {
    const stats = buildMonthSpendStats({
      incomeCents: 300000,
      consumedCents: 330000,
      projectedCents: 360000,
      consumedPercent: 110,
    }).map(plain);

    expect(stats[2]).toEqual({
      key: "available",
      label: "Estourado em",
      value: "R$ 300,00",
      detail: null,
    });
  });

  it("trata consumo igual à renda como disponível zerado, não estouro", () => {
    const stats = buildMonthSpendStats({
      incomeCents: 300000,
      consumedCents: 300000,
      projectedCents: 300000,
      consumedPercent: 100,
    }).map(plain);

    expect(stats[2]).toEqual({
      key: "available",
      label: "Ainda disponível",
      value: "R$ 0,00",
      detail: null,
    });
  });

  it("arredonda o percentual exibido e normaliza entradas negativas", () => {
    const stats = buildMonthSpendStats({
      incomeCents: -100,
      consumedCents: -200,
      projectedCents: -300,
      consumedPercent: 87.5,
    }).map(plain);

    expect(stats[0].value).toBe("R$ 0,00");
    expect(stats[1].detail).toBe("88% da renda");
    expect(stats[3].value).toBe("R$ 0,00");
  });
});

describe("buildDailyAllowanceStats", () => {
  it("sem meta mostra só Por dia com o valor planejado e o hoje entre parênteses", () => {
    const stats = buildDailyAllowanceStats({
      allowance: allowance({
        plannedDailyCents: 10000,
        dailyCents: 15000,
        effectiveDailyCents: 10000,
        freeBudgetCents: 300000,
        remainingDays: 20,
      }),
      showToday: true,
    }).map(plainAll);

    expect(stats).toEqual([
      {
        key: "daily",
        label: "Por dia",
        value: "R$ 100,00",
        detail: "(Hoje: R$ 150,00)",
      },
    ]);
  });

  it("acima do ritmo o valor principal cai e o hoje acompanha", () => {
    const stats = buildDailyAllowanceStats({
      allowance: allowance({
        plannedDailyCents: 10000,
        dailyCents: 8000,
        effectiveDailyCents: 8000,
        freeBudgetCents: 160000,
        remainingDays: 20,
      }),
      showToday: true,
    }).map(plainAll);

    expect(stats[0]).toEqual({
      key: "daily",
      label: "Por dia",
      value: "R$ 80,00",
      detail: "(Hoje: R$ 80,00)",
    });
  });

  it("na prévia de ciclo futuro não mostra o valor de hoje", () => {
    const stats = buildDailyAllowanceStats({
      allowance: allowance({
        plannedDailyCents: 13100,
        dailyCents: 12433,
        effectiveDailyCents: 12433,
        freeBudgetCents: 373000,
        remainingDays: 30,
      }),
      showToday: false,
    }).map(plainAll);

    expect(stats[0].detail).toBeNull();
    expect(stats[0].value).toBe("R$ 124,33");
  });

  it("sem dados não mostra o parêntese de hoje e zera o valor", () => {
    const stats = buildDailyAllowanceStats({
      allowance: allowance({ hasData: false }),
      showToday: true,
    }).map(plainAll);

    expect(stats).toEqual([
      {
        key: "daily",
        label: "Por dia",
        value: "R$ 0,00",
        detail: null,
      },
    ]);
  });

  it("arredonda a diária efetiva em centavos", () => {
    const stats = buildDailyAllowanceStats({
      allowance: allowance({ effectiveDailyCents: 12903 }),
      showToday: false,
    }).map(plainAll);

    expect(stats[0].value).toBe("R$ 129,03");
  });

  it("com meta mostra Por dia (sem meta) e Meta/Atual", () => {
    const stats = buildDailyAllowanceStats({
      allowance: allowance({
        plannedDailyCents: 6000,
        dailyCents: 9000,
        effectiveDailyCents: 6000,
        freeBudgetCents: 200000,
        remainingDays: 20,
      }),
      withoutGoal: allowance({
        plannedDailyCents: 10000,
        dailyCents: 15000,
        effectiveDailyCents: 10000,
        freeBudgetCents: 300000,
        remainingDays: 20,
      }),
      showToday: true,
      goalCents: 100000,
      savedCents: 30000,
    }).map(plainAll);

    expect(stats).toEqual([
      {
        key: "daily",
        label: "Por dia",
        value: "R$ 100,00",
        detail: "(Hoje: R$ 150,00)",
      },
      {
        key: "daily-goal",
        label: "Meta/Atual",
        value: "R$ 1.000,00 / R$ 300,00",
        detail: null,
      },
    ]);
  });

  it("meta com guardado zero mostra R$ 0,00 no Atual", () => {
    const stats = buildDailyAllowanceStats({
      allowance: allowance({ effectiveDailyCents: 5000 }),
      withoutGoal: allowance({ effectiveDailyCents: 5000 }),
      showToday: false,
      goalCents: 100000,
      savedCents: 0,
    }).map(plainAll);

    expect(stats[1]).toEqual({
      key: "daily-goal",
      label: "Meta/Atual",
      value: "R$ 1.000,00 / R$ 0,00",
      detail: null,
    });
  });

  it("sem meta (goalCents 0 ou ausente) não cria o tile Meta/Atual", () => {
    const withoutGoal = allowance({ effectiveDailyCents: 8000 });

    for (const goalCents of [0, undefined]) {
      const stats = buildDailyAllowanceStats({
        allowance: withoutGoal,
        withoutGoal,
        showToday: false,
        goalCents,
      }).map(plainAll);

      expect(stats.map((stat) => stat.key)).toEqual(["daily"]);
    }
  });

  it("normaliza guardado negativo para zero", () => {
    const stats = buildDailyAllowanceStats({
      allowance: allowance({ effectiveDailyCents: 5000 }),
      withoutGoal: allowance({ effectiveDailyCents: 5000 }),
      showToday: false,
      goalCents: 100000,
      savedCents: -5000,
    }).map(plainAll);

    expect(stats[1].value).toBe("R$ 1.000,00 / R$ 0,00");
  });
});
