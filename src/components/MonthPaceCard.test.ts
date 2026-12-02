import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { monthPace, monthPaceCardView } from "@/lib/month-pace";
import MonthPaceCard from "./MonthPaceCard";

function render(
  input: Parameters<typeof monthPace>[0],
): string {
  return renderToStaticMarkup(
    createElement(MonthPaceCard, {
      view: monthPaceCardView(monthPace(input), input),
    }),
  ).replace(/\u00a0/g, " ");
}

describe("MonthPaceCard (renderização)", () => {
  it("exibe título, percentual, marcador de mês decorrido e veredito", () => {
    const html = render({
      incomeCents: 1000000,
      consumedCents: 420000,
      elapsedDays: 15,
      daysInMonth: 30,
    });

    expect(html).toContain("Consumo do mês calendário");
    expect(html).toContain("42% da renda do mês consumida");
    expect(html).toContain("Mês decorrido: 50% · dia 15 de 30");
    expect(html).toContain("Renda do mês: R$ 10.000,00");
    expect(html).toContain("Consumido do mês: R$ 4.200,00");
    expect(html).toContain("Dentro do ritmo do mês.");
  });

  it("acima do ritmo usa o texto âmbar e cita o veredito no aria", () => {
    const html = render({
      incomeCents: 1000000,
      consumedCents: 700000,
      elapsedDays: 10,
      daysInMonth: 30,
    });

    expect(html).toContain("Acima do ritmo do mês.");
    expect(html).toContain('role="img"');
    expect(html).toMatch(
      /aria-label="Consumo do mês calendário: 70% da renda do mês consumida\. Mês decorrido: 33% · dia 10 de 30\. Acima do ritmo do mês\."/,
    );
    // Marcador do mês decorrido posicionado em 33%.
    expect(html).toContain("left:33%");
  });

  it("sem dados mostra o rótulo vazio e omite a linha de ritmo", () => {
    const html = render({
      incomeCents: 0,
      consumedCents: 0,
      elapsedDays: 5,
      daysInMonth: 30,
    });

    expect(html).toContain("Sem dados do mês");
    expect(html).toContain("Mês decorrido: 17% · dia 5 de 30");
    expect(html).not.toContain("Dentro do ritmo do mês.");
    expect(html).not.toContain("Acima do ritmo do mês.");
  });
});
