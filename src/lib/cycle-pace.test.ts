import { describe, expect, it } from "vitest";
import { cyclePace, cyclePaceCardView } from "./cycle-pace";

const base = {
  percent: 71,
  basisLabel: "Orçamento variável",
  elapsedDays: 18,
  daysInCycle: 30,
};

describe("cyclePace", () => {
  it("dia 18 de um ciclo de 30 dias = 60% decorrido", () => {
    const pace = cyclePace(base);

    expect(pace.percent).toBe(71);
    expect(pace.elapsedPercent).toBe(60);
    // 71% > 60% → acima do ritmo.
    expect(pace.inside).toBe(false);
  });

  it("empate (consumo = ciclo decorrido) é dentro do ritmo", () => {
    expect(cyclePace({ ...base, percent: 60 }).inside).toBe(true);
  });

  it("arredonda o decorrido e trata meses de 28–31 dias", () => {
    // Dia 1 de 28 → 4% (arredondamento de 3,57).
    expect(
      cyclePace({ ...base, elapsedDays: 1, daysInCycle: 28 }).elapsedPercent,
    ).toBe(4);
    for (const daysInCycle of [28, 29, 30, 31]) {
      expect(
        cyclePace({ ...base, elapsedDays: daysInCycle, daysInCycle })
          .elapsedPercent,
      ).toBe(100);
    }
  });

  it("clamp de dias e percentual: 0 e fora da faixa não estouram", () => {
    expect(
      cyclePace({ ...base, elapsedDays: 0, daysInCycle: 30 }).elapsedPercent,
    ).toBe(0);
    expect(
      cyclePace({ ...base, elapsedDays: 45, daysInCycle: 30 }).elapsedPercent,
    ).toBe(100);
    expect(cyclePace({ ...base, percent: -10 }).percent).toBe(0);
    expect(cyclePace({ ...base, percent: Number.NaN }).percent).toBe(0);
  });
});

describe("cyclePaceCardView", () => {
  it("textos exatos com a base do orçamento variável", () => {
    const view = cyclePaceCardView(cyclePace(base), base);

    expect(view.state).toBe("above");
    expect(view.title).toBe("Ritmo do ciclo");
    expect(view.percentLabel).toBe("Orçamento variável: 71% consumido");
    expect(view.elapsedLabel).toBe("Ciclo decorrido: 60% · dia 18 de 30");
    expect(view.paceLabel).toBe("Acima do ritmo do ciclo.");
    expect(view.ariaLabel).toBe(
      "Ritmo do ciclo: Orçamento variável: 71% consumido. Ciclo decorrido: 60% · dia 18 de 30. Acima do ritmo do ciclo.",
    );
  });

  it("dentro do ritmo cita a base da renda do ciclo", () => {
    const input = { ...base, percent: 50, basisLabel: "Renda do ciclo" };
    const view = cyclePaceCardView(cyclePace(input), input);

    expect(view.state).toBe("inside");
    expect(view.percentLabel).toBe("Renda do ciclo: 50% consumido");
    expect(view.paceLabel).toBe("Dentro do ritmo do ciclo.");
  });

  it("ciclo no primeiro dia nunca é acima (0% decorrido)", () => {
    const input = { ...base, percent: 20, elapsedDays: 1, daysInCycle: 30 };
    const view = cyclePaceCardView(cyclePace(input), input);

    expect(view.elapsedPercent).toBe(3);
    expect(view.state).toBe("above");
  });
});
