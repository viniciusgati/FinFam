import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  cycleWindow,
  dailyAllowanceCard,
  type DailyAllowance,
} from "@/lib/cycle";
import DailyAllowanceCard from "./DailyAllowanceCard";

const NOW = new Date("2026-03-25T15:00:00.000Z");

function makeAllowance(overrides: Partial<DailyAllowance>): DailyAllowance {
  return {
    dailyCents: 0,
    freeBudgetCents: 0,
    remainingDays: 10,
    variableSpentCents: 0,
    elapsedDays: 0,
    hasData: true,
    window: cycleWindow(NOW, 1),
    ...overrides,
  };
}

function render(
  allowance: DailyAllowance,
  options?: { showToday?: boolean; withoutGoal?: DailyAllowance },
): string {
  return renderToStaticMarkup(
    createElement(DailyAllowanceCard, {
      card: dailyAllowanceCard(allowance, options),
      withoutGoal: options?.withoutGoal,
    }),
  ).replace(/\u00a0/g, " ");
}

describe("DailyAllowanceCard (renderização)", () => {
  it("mostra a diária em R$, os dias restantes e o tile Por dia", () => {
    const html = render(
      makeAllowance({
        dailyCents: 12500,
        freeBudgetCents: 325000,
        remainingDays: 26,
      }),
    );

    expect(html).toContain("R$ 125,00");
    expect(html).toContain("26 dias restantes no ciclo");
    expect(html).toContain("Por dia");
    expect(html).toContain("Hoje");
  });

  it("mostra o rótulo do período do ciclo e o saldo restante", () => {
    const html = render(
      makeAllowance({
        dailyCents: 12500,
        freeBudgetCents: 325000,
        remainingDays: 26,
        window: cycleWindow(NOW, 20),
      }),
    );

    expect(html).toContain("Ciclo financeiro · início dia 20");
    expect(html).toContain("Ainda tem R$ 3.250,00 até o fim do ciclo");
  });

  it("quando o ciclo coincide com o mês, explica no rótulo do período", () => {
    const html = render(makeAllowance({}));

    expect(html).toContain(
      "Ciclo financeiro · início dia 1 (coincide com o mês)",
    );
  });

  it("inclui o rótulo do período no aria-label da seção", () => {
    const html = render(makeAllowance({ window: cycleWindow(NOW, 20) }));
    const match = html.match(/aria-label="([^"]*)"/);

    expect(match?.[1]).toContain("Ciclo financeiro · início dia 20");
  });

  it("no-data mostra Sem dados do ciclo e não exibe tiles nem saldo", () => {
    const html = render(makeAllowance({ hasData: false }));

    expect(html).toContain("Sem dados do ciclo");
    expect(html).not.toContain("Ainda tem");
    expect(html).not.toContain(">Por dia<");
    expect(html).not.toContain(">Hoje<");
  });

  it("orçamento esgotado mostra R$ 0,00 por dia", () => {
    const html = render(makeAllowance({ freeBudgetCents: 0 }));

    expect(html).toContain("R$ 0,00");
    expect(html).toContain("Orçamento do ciclo esgotado");
  });

  it("ciclo estourado mostra a diária negativa", () => {
    const html = render(
      makeAllowance({ dailyCents: -1250, freeBudgetCents: 0, remainingDays: 8 }),
    );

    expect(html).toContain("-R$ 12,50");
    expect(html).toContain("Orçamento do ciclo estourado");
  });

  it("remainingDays = 0 mostra Último dia do ciclo", () => {
    const html = render(
      makeAllowance({ dailyCents: 5000, freeBudgetCents: 5000, remainingDays: 0 }),
    );

    expect(html).toContain("R$ 50,00");
    expect(html).toContain("Último dia do ciclo");
  });

  it("sem meta exibe os tiles Por dia e Hoje, sem rótulos de meta", () => {
    const html = render(
      makeAllowance({
        dailyCents: 15000,
        freeBudgetCents: 300000,
        remainingDays: 20,
      }),
    );

    expect(html).toContain(">Por dia<");
    expect(html).toContain(">Hoje<");
    // Hoje = orçamento menos as diárias dos dias que ainda vêm
    // (300.000 − 150,00 × 19 = R$ 150,00).
    expect(html).toContain("R$ 150,00");
    expect(html).not.toContain("c/ meta");
  });

  it("com meta exibe os quatro tiles: por dia e hoje, sem e com a meta", () => {
    const withGoal = makeAllowance({
      dailyCents: 10000,
      freeBudgetCents: 200000,
      remainingDays: 20,
    });
    const withoutGoal = makeAllowance({
      dailyCents: 15000,
      freeBudgetCents: 300000,
      remainingDays: 20,
    });

    const html = render(withGoal, { withoutGoal });

    expect(html).toContain(">Por dia<");
    expect(html).toContain(">Por dia c/ meta<");
    expect(html).toContain(">Hoje<");
    expect(html).toContain(">Hoje c/ meta<");
    // Base sem a meta: R$ 150,00 por dia.
    expect(html).toContain("R$ 150,00");
    // Principal (com a meta): R$ 100,00.
    expect(html).toContain("R$ 100,00");
  });

  it("no-data com meta não exibe tiles de meta nem NaN", () => {
    const withGoal = makeAllowance({ hasData: false });
    const withoutGoal = makeAllowance({ hasData: false });

    const html = render(withGoal, { withoutGoal });

    expect(html).toContain("Sem dados do ciclo");
    expect(html).not.toContain("c/ meta");
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("Infinity");
  });

  it("showToday = false (prévia de ciclo futuro) omite os tiles de Hoje", () => {
    const withGoal = makeAllowance({
      dailyCents: 10000,
      freeBudgetCents: 200000,
      remainingDays: 20,
    });
    const withoutGoal = makeAllowance({
      dailyCents: 15000,
      freeBudgetCents: 300000,
      remainingDays: 20,
    });

    const html = render(withGoal, { showToday: false, withoutGoal });

    expect(html).toContain(">Por dia<");
    expect(html).toContain(">Por dia c/ meta<");
    expect(html).not.toContain(">Hoje<");
    expect(html).not.toContain(">Hoje c/ meta<");
  });

  it("leva ao glossário da diária sem mudar o aria-label do card", () => {
    const html = render(makeAllowance({ window: cycleWindow(NOW, 20) }));

    expect(html).toContain('href="/ajuda#diaria"');
    expect(html).toContain('aria-label="Saiba mais sobre Diária"');
    expect(html).toContain(
      'aria-label="Pode gastar por dia: R$ 0,00. Orçamento do ciclo esgotado. Hoje você pode gastar R$ 0,00. Ciclo financeiro · início dia 20"',
    );
  });
});
