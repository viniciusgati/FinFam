import { describe, expect, it } from "vitest";
import { shiftMonthKey } from "./finance";
import {
  MONTH_NAV_TIMEOUT_MS,
  monthNavPhase,
  monthNavRequest,
  type MonthNavPhaseInput,
  type MonthNavRequestInput,
} from "./month-navigation";

function request(overrides: Partial<MonthNavRequestInput> = {}) {
  return monthNavRequest({
    displayMonth: "2026-11",
    queryMonthShift: 0,
    committedMonth: "2026-10",
    pendingMonth: null,
    ...overrides,
  });
}

function phase(overrides: Partial<MonthNavPhaseInput> = {}) {
  return monthNavPhase({
    pendingMonth: null,
    committedMonth: "2026-10",
    stalled: false,
    ...overrides,
  });
}

describe("monthNavRequest", () => {
  it("sem shift, próximo e anterior deslocam um mês da chave do banco", () => {
    const committed = "2026-10";

    expect(
      request({
        displayMonth: shiftMonthKey(committed, 1),
        committedMonth: committed,
      }),
    ).toBe(shiftMonthKey(committed, 1));

    expect(
      request({
        displayMonth: shiftMonthKey(committed, -1),
        committedMonth: committed,
      }),
    ).toBe(shiftMonthKey(committed, -1));
  });

  it("com queryMonthShift 1, o mês exibido 2026-11 vira ?mes=2026-10", () => {
    expect(
      request({
        displayMonth: "2026-11",
        queryMonthShift: 1,
        committedMonth: "2026-09",
      }),
    ).toBe("2026-10");
  });

  it("ignora mês vazio (input type=month limpo)", () => {
    expect(request({ displayMonth: "" })).toBeNull();
  });

  it("ignora o mês já confirmado pelo servidor", () => {
    expect(request({ displayMonth: "2026-10", committedMonth: "2026-10" })).toBeNull();
  });

  it("ignora o segundo clique no mesmo mês (dedupe do pendingMonth)", () => {
    expect(
      request({
        displayMonth: "2026-11",
        committedMonth: "2026-10",
        pendingMonth: "2026-11",
      }),
    ).toBeNull();
  });
});

describe("monthNavPhase", () => {
  it("fica idle sem pedido em voo", () => {
    expect(phase({ pendingMonth: null })).toBe("idle");
  });

  it("fica pending com pedido diferente do mês confirmado", () => {
    expect(phase({ pendingMonth: "2026-11" })).toBe("pending");
  });

  it("volta a idle quando o servidor confirma o mês pedido", () => {
    expect(phase({ pendingMonth: "2026-11", committedMonth: "2026-11" })).toBe(
      "idle",
    );
  });

  it("vira stalled quando o watchdog dispara", () => {
    expect(phase({ pendingMonth: "2026-11", stalled: true })).toBe("stalled");
  });

  it("stalled com pedido já confirmado continua idle", () => {
    expect(
      phase({ pendingMonth: "2026-11", committedMonth: "2026-11", stalled: true }),
    ).toBe("idle");
  });
});

describe("MONTH_NAV_TIMEOUT_MS", () => {
  it("é de 10 segundos", () => {
    expect(MONTH_NAV_TIMEOUT_MS).toBe(10_000);
  });
});
