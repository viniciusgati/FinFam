import { describe, expect, it } from "vitest";
import { cyclePace, cyclePaceStatus } from "./cycle-pace";

const base = {
  percent: 71,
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

describe("cyclePaceStatus", () => {
  it("acima do ritmo: marcador em 60% e veredito exato", () => {
    expect(cyclePaceStatus(base)).toEqual({
      elapsedPercent: 60,
      inside: false,
      label: "Acima do ritmo do ciclo.",
      deltaCents: null,
      deltaLabel: null,
    });
  });

  it("dentro do ritmo (inclusive no empate)", () => {
    expect(cyclePaceStatus({ ...base, percent: 50 }).label).toBe(
      "Dentro do ritmo do ciclo.",
    );
    expect(cyclePaceStatus({ ...base, percent: 60 }).label).toBe(
      "Dentro do ritmo do ciclo.",
    );
  });
});

describe("cyclePaceStatus (diferença em R$)", () => {
  const normalize = (value: string) => value.replace(/\u00a0/g, " ");

  it("acima do ritmo: diferença positiva e texto exato", () => {
    const status = cyclePaceStatus({ ...base, baseCents: 500000 });

    expect(status.elapsedPercent).toBe(60);
    expect(status.deltaCents).toBe(55000);
    expect(normalize(status.deltaLabel ?? "")).toBe(
      "R$ 550,00 acima do ritmo até hoje",
    );
  });

  it("abaixo do ritmo: diferença negativa e texto exato", () => {
    const status = cyclePaceStatus({ ...base, percent: 50, baseCents: 500000 });

    expect(status.deltaCents).toBe(-50000);
    expect(normalize(status.deltaLabel ?? "")).toBe(
      "R$ 500,00 abaixo do ritmo até hoje",
    );
  });

  it("empate: diferença zero e sem texto", () => {
    const status = cyclePaceStatus({ ...base, percent: 60, baseCents: 500000 });

    expect(status.deltaCents).toBe(0);
    expect(status.deltaLabel).toBeNull();
  });

  it("arredonda a diferença em centavos", () => {
    const status = cyclePaceStatus({ ...base, baseCents: 333333 });

    // 333333 × (71 − 60) / 100 = 36666,63 → 36667.
    expect(status.deltaCents).toBe(36667);
    expect(normalize(status.deltaLabel ?? "")).toBe(
      "R$ 366,67 acima do ritmo até hoje",
    );
  });

  it("sem base válida não inventa diferença", () => {
    for (const baseCents of [
      undefined,
      0,
      -1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ]) {
      const status = cyclePaceStatus({ ...base, baseCents });
      expect(status.deltaCents).toBeNull();
      expect(status.deltaLabel).toBeNull();
    }
  });

  it("percentual negativo ou NaN continua normalizado e finito", () => {
    const negative = cyclePaceStatus({ ...base, percent: -10, baseCents: 500000 });
    expect(negative.deltaCents).toBe(-300000);
    expect(normalize(negative.deltaLabel ?? "")).toBe(
      "R$ 3.000,00 abaixo do ritmo até hoje",
    );

    const nan = cyclePaceStatus({
      ...base,
      percent: Number.NaN,
      baseCents: 500000,
    });
    expect(nan.deltaCents).toBe(-300000);
    expect(nan.deltaLabel).not.toBeNull();
  });
});
