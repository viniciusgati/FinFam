import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  disconnectTestDatabase,
  getTestPrisma,
  requireTestDatabase,
  resetDatabase,
} from "../test/integration";
import { fallbackCardColor } from "./card-cycle";
import { loadCardCycleMarkers } from "./card-cycle-data";

// Falha de forma explícita sem `TEST_DATABASE_URL`; nunca toca SQLite.
requireTestDatabase();

const prisma = getTestPrisma();

/**
 * 03/12/2026, meio-dia no fuso da família. Janelas do ciclo financeiro com
 * início no dia 15: corrente 15/11–15/12 e futura 15/12–15/01.
 */
const NOW = new Date("2026-12-03T15:00:00.000Z");
const CURRENT_WINDOW = {
  start: new Date("2026-11-15T03:00:00.000Z"),
  nextStart: new Date("2026-12-15T03:00:00.000Z"),
};
const FUTURE_WINDOW = {
  start: new Date("2026-12-15T03:00:00.000Z"),
  nextStart: new Date("2027-01-15T03:00:00.000Z"),
};

describe("loadCardCycleMarkers — integração com PostgreSQL", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it("na janela corrente entram só os cartões que fecham nela (fechou hoje sai)", async () => {
    await prisma.creditCard.create({
      data: { name: "Nubank", closingDay: 5, dueDay: 12 },
    });
    // Cartão da esposa: fechou hoje (03/12); o próximo fechamento é 03/01,
    // que compete no ciclo FUTURO — não pode aparecer no corrente.
    await prisma.creditCard.create({
      data: { name: "Fran", closingDay: 3, dueDay: 10 },
    });
    await prisma.creditCard.create({
      data: { name: "C6", closingDay: 10, dueDay: 15, active: false },
    });

    const markers = await loadCardCycleMarkers(CURRENT_WINDOW, NOW);

    expect(markers.map((marker) => marker.name)).toEqual(["Nubank"]);
    // 05/12 − 15/11 = 20 dias de janela de 30 ⇒ 67%.
    expect(markers[0].elapsedPercent).toBe(67);
    expect(markers[0].chipLabel).toBe(
      "Nubank · fatura fecha dia 05/12 · em 2 dias",
    );
    expect(markers[0].title).toBe("Nubank");
  });

  it("na prévia do ciclo futuro entra o cartão cujo próximo fechamento cai nela", async () => {
    await prisma.creditCard.create({
      data: { name: "Nubank", closingDay: 5, dueDay: 12 },
    });
    await prisma.creditCard.create({
      data: { name: "Fran", closingDay: 3, dueDay: 10 },
    });

    const markers = await loadCardCycleMarkers(FUTURE_WINDOW, NOW);

    expect(markers.map((marker) => marker.name)).toEqual(["Fran"]);
    // 03/01 − 15/12 = 19 dias de janela de 31 ⇒ 61%.
    expect(markers[0].elapsedPercent).toBe(61);
    expect(markers[0].chipLabel).toBe(
      "Fran · fatura fecha dia 03/01 · em 31 dias",
    );
  });

  it("usa a cor cadastrada; cartão sem cor deriva do nome", async () => {
    const colorida = await prisma.creditCard.create({
      data: {
        name: "Nubank",
        closingDay: 5,
        dueDay: 12,
        color: "#DC2626",
      },
    });
    await prisma.creditCard.create({
      data: { name: "Inter", closingDay: 10, dueDay: 20 },
    });

    const markers = await loadCardCycleMarkers(CURRENT_WINDOW, NOW);

    expect(
      markers.find((marker) => marker.id === colorida.id)?.color,
    ).toBe("#dc2626");
    expect(
      markers.find((marker) => marker.name === "Inter")?.color,
    ).toBe(fallbackCardColor("Inter"));
  });
});
