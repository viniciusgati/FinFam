import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cyclePace, cyclePaceCardView } from "@/lib/cycle-pace";
import CyclePaceCard from "./CyclePaceCard";

function render(
  input: Parameters<typeof cyclePace>[0],
): string {
  return renderToStaticMarkup(
    createElement(CyclePaceCard, {
      view: cyclePaceCardView(cyclePace(input), input),
    }),
  ).replace(/\u00a0/g, " ");
}

describe("CyclePaceCard (renderização)", () => {
  it("exibe título, % consumido, marcador do ciclo decorrido e veredito", () => {
    const html = render({
      percent: 71,
      basisLabel: "Orçamento variável",
      elapsedDays: 18,
      daysInCycle: 30,
    });

    expect(html).toContain("Ritmo do ciclo");
    expect(html).toContain("Orçamento variável: 71% consumido");
    expect(html).toContain("Ciclo decorrido: 60% · dia 18 de 30");
    expect(html).toContain("Acima do ritmo do ciclo.");
    expect(html).toContain('role="img"');
  });

  it("dentro do ritmo usa o texto verde e o marcador na posição certa", () => {
    const html = render({
      percent: 50,
      basisLabel: "Renda do ciclo",
      elapsedDays: 15,
      daysInCycle: 30,
    });

    expect(html).toContain("Dentro do ritmo do ciclo.");
    expect(html).toContain("Ciclo decorrido: 50% · dia 15 de 30");
    expect(html).toContain("left:50%");
  });
});
