import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildSpendAdvice } from "@/lib/spend-advice";
import SpendAdviceCard from "./SpendAdviceCard";
import ValuesVisibility from "./ValuesVisibility";

function render(
  overrides: Partial<Parameters<typeof buildSpendAdvice>[0]> = {},
): string {
  const advice = buildSpendAdvice({
    windowDays: 30,
    elapsedDays: 10,
    incomeCents: 300000,
    fixedExpensesCents: 90000,
    variableConsumedCents: 98000,
    isCurrentCycle: true,
    ...overrides,
  });

  if (advice === null) return "";
  return renderToStaticMarkup(
    createElement(SpendAdviceCard, { advice }),
  ).replace(/\u00a0/g, " ");
}

describe("SpendAdviceCard (renderização)", () => {
  it("mostra o alerta adiantado em âmbar com role=status", () => {
    const html = render();

    expect(html).toContain(
      "Segure o consumo por 4 dias para se manter dentro do necessário.",
    );
    expect(html).toContain("bg-status-warn/15");
    expect(html).toContain("text-status-warn");
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
  });

  it("mostra o no ritmo em verde", () => {
    const html = render({ variableConsumedCents: 70000 });

    expect(html).toContain(
      "No ritmo esperado: continue assim para fechar o ciclo dentro do orçamento.",
    );
    expect(html).toContain("bg-status-ok/10");
    expect(html).toContain("text-status-ok");
  });

  it("mostra o estouro em vermelho com role=alert", () => {
    const html = render({ variableConsumedCents: 220000 });

    expect(html).toContain("Orçamento variável do ciclo estourado");
    expect(html).toContain("bg-status-danger/10");
    expect(html).toContain("text-status-danger");
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-live="assertive"');
  });

  it("não renderiza nada quando o motor devolve null", () => {
    expect(render({ isCurrentCycle: false })).toBe("");
    expect(render({ elapsedDays: 0 })).toBe("");
  });
});

describe("SpendAdviceCard (valores ocultos no dashboard)", () => {
  it("mascara o R$ do alerta dentro do provider", () => {
    const advice = buildSpendAdvice({
      windowDays: 30,
      elapsedDays: 10,
      incomeCents: 300000,
      fixedExpensesCents: 90000,
      variableConsumedCents: 220000,
      isCurrentCycle: true,
    });
    if (advice === null) throw new Error("esperava alerta de estouro");

    const html = renderToStaticMarkup(
      createElement(ValuesVisibility, null, createElement(SpendAdviceCard, { advice })),
    ).replace(/\u00a0/g, " ");

    expect(html).toContain('data-values-hidden="true"');
    expect(html).toContain("R$ ****");
    expect(html).not.toContain("R$ 100,00");
    expect(html).toContain("Orçamento variável do ciclo estourado");
  });
});
