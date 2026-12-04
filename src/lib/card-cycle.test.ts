import { describe, expect, it } from "vitest";
import {
  CARD_COLORS,
  cardCycle,
  cardCycleChipLabel,
  cardCycleMarker,
  closingCountdownShort,
  fallbackCardColor,
  nextCardClosing,
  resolveCardColor,
} from "./card-cycle";

// Fuso fixo da família; `now` sempre injetado (nunca `Date.now()`).
const TZ = "America/Sao_Paulo";

describe("cardCycle", () => {
  it("meio do ciclo: fechamento 5, hoje 03/12 ⇒ ciclo 06/11–05/12 (30 dias), 28 decorridos, 93%", () => {
    const position = cardCycle(5, new Date("2026-12-03T15:00:00.000Z"), TZ);

    expect(position.start.toISOString()).toBe("2026-11-06T03:00:00.000Z");
    expect(position.closing.toISOString()).toBe("2026-12-05T03:00:00.000Z");
    expect(position.daysInCycle).toBe(30);
    expect(position.elapsedDays).toBe(28);
    expect(position.elapsedPercent).toBe(93);
    expect(position.daysUntilClosing).toBe(2);
  });

  it("no dia do fechamento o ciclo está completo: 100% e fecha hoje", () => {
    const position = cardCycle(5, new Date("2026-12-05T15:00:00.000Z"), TZ);

    expect(position.elapsedDays).toBe(30);
    expect(position.elapsedPercent).toBe(100);
    expect(position.daysUntilClosing).toBe(0);
  });

  it("no dia seguinte ao fechamento começa o ciclo novo: dia 1 de 31", () => {
    const position = cardCycle(5, new Date("2026-12-06T15:00:00.000Z"), TZ);

    expect(position.start.toISOString()).toBe("2026-12-06T03:00:00.000Z");
    expect(position.closing.toISOString()).toBe("2027-01-05T03:00:00.000Z");
    expect(position.daysInCycle).toBe(31);
    expect(position.elapsedDays).toBe(1);
    expect(position.elapsedPercent).toBe(3);
    expect(position.daysUntilClosing).toBe(30);
  });

  it("compra no dia do fechamento pertence ao ciclo que fecha naquele dia (regra b)", () => {
    // Hoje 20/12 com fechamento 20: ainda é o ciclo 21/11–20/12, não o novo.
    const position = cardCycle(20, new Date("2026-12-20T15:00:00.000Z"), TZ);

    expect(position.closing.toISOString()).toBe("2026-12-20T03:00:00.000Z");
    expect(position.elapsedPercent).toBe(100);
  });

  it("dia depois do fechamento vai para o ciclo que fecha no mês seguinte", () => {
    const position = cardCycle(20, new Date("2026-12-25T15:00:00.000Z"), TZ);

    expect(position.start.toISOString()).toBe("2026-12-21T03:00:00.000Z");
    expect(position.closing.toISOString()).toBe("2027-01-20T03:00:00.000Z");
    expect(position.daysInCycle).toBe(31);
    expect(position.elapsedDays).toBe(5);
    expect(position.elapsedPercent).toBe(16);
    expect(position.daysUntilClosing).toBe(26);
  });

  it("fechamento 31 vira 30 em mês de 30 (novembro)", () => {
    const position = cardCycle(31, new Date("2026-11-15T15:00:00.000Z"), TZ);

    expect(position.start.toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(position.closing.toISOString()).toBe("2026-11-30T03:00:00.000Z");
    expect(position.daysInCycle).toBe(30);
    expect(position.elapsedDays).toBe(15);
    expect(position.elapsedPercent).toBe(50);
  });

  it("fechamento 31 vira 28 em fevereiro não bissexto", () => {
    const position = cardCycle(31, new Date("2027-02-15T15:00:00.000Z"), TZ);

    expect(position.start.toISOString()).toBe("2027-02-01T03:00:00.000Z");
    expect(position.closing.toISOString()).toBe("2027-02-28T03:00:00.000Z");
    expect(position.daysInCycle).toBe(28);
    expect(position.elapsedDays).toBe(15);
    expect(position.elapsedPercent).toBe(54);
    expect(position.daysUntilClosing).toBe(13);
  });

  it("virada de ano: fechamento 20 com hoje 25/12 fecha em 20/01", () => {
    const position = cardCycle(20, new Date("2026-12-25T15:00:00.000Z"), TZ);

    expect(position.closing.toISOString()).toBe("2027-01-20T03:00:00.000Z");
  });

  it("arredonda o % decorrido pelo mesmo critério do ritmo do ciclo", () => {
    // Dia 1 de 28 → 4% (arredondamento de 3,57): ciclo 01/03–28/03.
    expect(
      cardCycle(28, new Date("2027-03-01T15:00:00.000Z"), TZ).elapsedPercent,
    ).toBe(4);
    // Dia 27 de 28 → 96% (arredondamento de 96,43).
    expect(
      cardCycle(28, new Date("2027-03-27T15:00:00.000Z"), TZ).elapsedPercent,
    ).toBe(96);
  });

  it("o ciclo que fecha em 28/02 começa em 29/01 e tem 31 dias", () => {
    const position = cardCycle(28, new Date("2027-02-27T15:00:00.000Z"), TZ);

    expect(position.start.toISOString()).toBe("2027-01-29T03:00:00.000Z");
    expect(position.closing.toISOString()).toBe("2027-02-28T03:00:00.000Z");
    expect(position.daysInCycle).toBe(31);
    expect(position.elapsedDays).toBe(30);
    expect(position.elapsedPercent).toBe(97);
    expect(position.daysUntilClosing).toBe(1);
  });
});

describe("nextCardClosing", () => {
  it("fechamento adiante no mês: o próximo fechamento é o deste mês", () => {
    // Hoje 03/12, fechamento 5 ⇒ próximo fechamento 05/12.
    expect(
      nextCardClosing(5, new Date("2026-12-03T15:00:00.000Z"), TZ).toISOString(),
    ).toBe("2026-12-05T03:00:00.000Z");
  });

  it("hoje é o dia do fechamento: o próximo fechamento é no mês seguinte", () => {
    // Hoje 03/12 com fechamento 3: o ciclo fechou hoje; o próximo é 03/01 —
    // é ele que compete no ciclo financeiro futuro.
    expect(
      nextCardClosing(3, new Date("2026-12-03T15:00:00.000Z"), TZ).toISOString(),
    ).toBe("2027-01-03T03:00:00.000Z");
  });

  it("dia depois do fechamento: o próximo fechamento é no mês seguinte", () => {
    expect(
      nextCardClosing(20, new Date("2026-12-25T15:00:00.000Z"), TZ).toISOString(),
    ).toBe("2027-01-20T03:00:00.000Z");
  });

  it("fechamento 31 com clamp: fechou hoje em 30/11, o próximo é 31/12", () => {
    expect(
      nextCardClosing(31, new Date("2026-11-30T15:00:00.000Z"), TZ).toISOString(),
    ).toBe("2026-12-31T03:00:00.000Z");
  });
});

describe("closingCountdownShort", () => {
  it("textos exatos curtos", () => {
    expect(closingCountdownShort(0)).toBe("hoje");
    expect(closingCountdownShort(1)).toBe("amanhã");
    expect(closingCountdownShort(2)).toBe("em 2 dias");
    expect(closingCountdownShort(31)).toBe("em 31 dias");
  });
});

describe("cardCycleChipLabel", () => {
  it("rótulo exato do chip na cor do cartão (data + contagem)", () => {
    const closing = nextCardClosing(5, new Date("2026-12-03T15:00:00.000Z"), TZ);

    expect(cardCycleChipLabel("Nubank", closing, 2, TZ)).toBe(
      "Nubank · fatura fecha dia 05/12 · em 2 dias",
    );
  });

  it("fechamento no mês seguinte cita a data futura", () => {
    const closing = nextCardClosing(3, new Date("2026-12-03T15:00:00.000Z"), TZ);

    expect(cardCycleChipLabel("Inter", closing, 31, TZ)).toBe(
      "Inter · fatura fecha dia 03/01 · em 31 dias",
    );
  });
});

describe("resolveCardColor", () => {
  it("usa a cor cadastrada normalizada em minúsculas", () => {
    expect(resolveCardColor("#7C3AED", "Nubank")).toBe("#7c3aed");
    expect(resolveCardColor("#7c3aed", "Nubank")).toBe("#7c3aed");
  });

  it("sem cor (ou inválida) deriva da paleta pelo nome, sempre dentro dela", () => {
    for (const color of [null, undefined, "red", "#fff", "#12345"]) {
      const derived = resolveCardColor(color, "Nubank");
      expect(CARD_COLORS).toContain(derived);
      expect(derived).toBe(fallbackCardColor("Nubank"));
    }
  });

  it("fallback é determinístico por nome e separa nomes diferentes", () => {
    expect(fallbackCardColor("Nubank")).toBe(fallbackCardColor("Nubank"));
    const colors = ["Nubank", "Inter", "Itaú", "C6", "Santander"].map(
      fallbackCardColor,
    );
    for (const color of colors) {
      expect(CARD_COLORS).toContain(color);
    }
  });
});

describe("cardCycleMarker — atribuição pelo próximo fechamento", () => {
  // Janela do ciclo corrente (15/11–15/12) e da prévia futura (15/12–15/01),
  // com hoje 03/12 no fuso da família.
  const NOW = new Date("2026-12-03T15:00:00.000Z");
  const CURRENT_WINDOW = {
    start: new Date("2026-11-15T03:00:00.000Z"),
    nextStart: new Date("2026-12-15T03:00:00.000Z"),
  };
  const FUTURE_WINDOW = {
    start: new Date("2026-12-15T03:00:00.000Z"),
    nextStart: new Date("2027-01-15T03:00:00.000Z"),
  };

  it("cartão que fecha daqui a 2 dias aparece no ciclo corrente, na posição de 05/12", () => {
    const marker = cardCycleMarker(
      { id: "c1", name: "Nubank", color: "#dc2626", closingDay: 5 },
      CURRENT_WINDOW,
      NOW,
      TZ,
    );

    expect(marker).not.toBeNull();
    // 05/12 − 15/11 = 20 dias de janela de 30 ⇒ 67%.
    expect(marker?.elapsedPercent).toBe(67);
    expect(marker?.title).toBe("Nubank");
    expect(marker?.chipLabel).toBe(
      "Nubank · fatura fecha dia 05/12 · em 2 dias",
    );
  });

  it("cartão que fechou hoje (dia 3) NÃO aparece no ciclo corrente", () => {
    const marker = cardCycleMarker(
      { id: "c2", name: "Fran", color: null, closingDay: 3 },
      CURRENT_WINDOW,
      NOW,
      TZ,
    );

    expect(marker).toBeNull();
  });

  it("cartão que fechou hoje aparece na prévia do ciclo futuro (03/01, 63%)", () => {
    const marker = cardCycleMarker(
      { id: "c2", name: "Fran", color: "#7c3aed", closingDay: 3 },
      FUTURE_WINDOW,
      NOW,
      TZ,
    );

    expect(marker).not.toBeNull();
    // 03/01 − 15/12 = 19 dias de janela de 31 (15/12→15/01) ⇒ 61%; faltam 31 dias.
    expect(marker?.elapsedPercent).toBe(61);
    expect(marker?.chipLabel).toBe(
      "Fran · fatura fecha dia 03/01 · em 31 dias",
    );
  });

  it("cartão cujo próximo fechamento já passou da janela futura não aparece nela", () => {
    // Fecha dia 5: o próximo fechamento (05/12) é anterior à janela futura.
    const marker = cardCycleMarker(
      { id: "c1", name: "Nubank", color: null, closingDay: 5 },
      FUTURE_WINDOW,
      NOW,
      TZ,
    );

    expect(marker).toBeNull();
  });

  it("fechamento no primeiro dia da janela fica em 0% (inclusivo)", () => {
    // Fecha dia 15: o próximo fechamento é 15/12, início da janela futura.
    const marker = cardCycleMarker(
      { id: "c3", name: "Inter", color: null, closingDay: 15 },
      FUTURE_WINDOW,
      NOW,
      TZ,
    );

    expect(marker?.elapsedPercent).toBe(0);
    expect(marker?.chipLabel).toBe(
      "Inter · fatura fecha dia 15/12 · em 12 dias",
    );
  });

  it("usa a cor cadastrada; sem cor, deriva do nome", () => {
    const comCor = cardCycleMarker(
      { id: "c4", name: "Nubank", color: "#DC2626", closingDay: 5 },
      CURRENT_WINDOW,
      NOW,
      TZ,
    );
    expect(comCor?.color).toBe("#dc2626");

    const semCor = cardCycleMarker(
      { id: "c5", name: "Inter", color: null, closingDay: 5 },
      CURRENT_WINDOW,
      NOW,
      TZ,
    );
    expect(semCor?.color).toBe(fallbackCardColor("Inter"));
  });
});
