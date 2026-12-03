import { describe, expect, it } from "vitest";
import {
  CARD_COLORS,
  cardCycle,
  cardCycleChipLabel,
  cardCycleMarker,
  closingCountdownLabel,
  fallbackCardColor,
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

describe("closingCountdownLabel", () => {
  it("textos exatos de fechamento", () => {
    expect(closingCountdownLabel(0)).toBe("fecha hoje");
    expect(closingCountdownLabel(1)).toBe("fecha amanhã");
    expect(closingCountdownLabel(2)).toBe("fecha em 2 dias");
    expect(closingCountdownLabel(30)).toBe("fecha em 30 dias");
  });
});

describe("cardCycleChipLabel", () => {
  it("rótulo exato do chip na cor do cartão", () => {
    const position = cardCycle(5, new Date("2026-12-03T15:00:00.000Z"), TZ);

    expect(cardCycleChipLabel("Nubank", position)).toBe(
      "Nubank · 93% do ciclo do cartão · fecha em 2 dias",
    );
  });

  it("no dia do fechamento o chip diz fecha hoje", () => {
    const position = cardCycle(5, new Date("2026-12-05T15:00:00.000Z"), TZ);

    expect(cardCycleChipLabel("Inter", position)).toBe(
      "Inter · 100% do ciclo do cartão · fecha hoje",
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

describe("cardCycleMarker", () => {
  it("monta o marcador com cor cadastrada, hover com o nome e chip exato", () => {
    const marker = cardCycleMarker(
      { id: "c1", name: "Nubank", color: "#dc2626", closingDay: 5 },
      new Date("2026-12-03T15:00:00.000Z"),
      TZ,
    );

    expect(marker).toEqual({
      id: "c1",
      name: "Nubank",
      color: "#dc2626",
      title: "Nubank",
      elapsedPercent: 93,
      chipLabel: "Nubank · 93% do ciclo do cartão · fecha em 2 dias",
    });
  });

  it("sem cor cadastrada usa a cor derivada do nome", () => {
    const marker = cardCycleMarker(
      { id: "c2", name: "Inter", color: null, closingDay: 20 },
      new Date("2026-12-03T15:00:00.000Z"),
      TZ,
    );

    expect(marker.color).toBe(fallbackCardColor("Inter"));
    expect(marker.title).toBe("Inter");
  });
});
