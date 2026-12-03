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
 * 03/12/2026, meio-dia no fuso da família. Com fechamento dia 5, o ciclo do
 * cartão é 06/11–05/12 (30 dias) e hoje é o dia 28 (93%).
 */
const NOW = new Date("2026-12-03T15:00:00.000Z");

describe("loadCardCycleMarkers — integração com PostgreSQL", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it("um marcador por cartão ativo, em ordem de nome, com a posição no ciclo", async () => {
    await prisma.creditCard.create({
      data: { name: "Nubank", closingDay: 5, dueDay: 12 },
    });
    await prisma.creditCard.create({
      data: { name: "Inter", closingDay: 20, dueDay: 5 },
    });
    await prisma.creditCard.create({
      data: { name: "C6", closingDay: 10, dueDay: 15, active: false },
    });

    const markers = await loadCardCycleMarkers(NOW);

    expect(markers.map((marker) => marker.name)).toEqual(["Inter", "Nubank"]);

    const nubank = markers[1];
    expect(nubank.elapsedPercent).toBe(93);
    expect(nubank.chipLabel).toBe(
      "Nubank · 93% do ciclo do cartão · fecha em 2 dias",
    );
    expect(nubank.title).toBe("Nubank");

    // Fechamento 20 com hoje 03/12: ciclo 21/11–20/12 ainda nem fechou —
    // 13 dias decorridos de 30 (43%).
    const inter = markers[0];
    expect(inter.elapsedPercent).toBe(43);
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
      data: { name: "Inter", closingDay: 20, dueDay: 5 },
    });

    const markers = await loadCardCycleMarkers(NOW);

    expect(
      markers.find((marker) => marker.id === colorida.id)?.color,
    ).toBe("#dc2626");
    expect(
      markers.find((marker) => marker.name === "Inter")?.color,
    ).toBe(fallbackCardColor("Inter"));
  });

  it("cartão sem compras continua com marcador (o risco é a posição, não o valor)", async () => {
    const semCompras = await prisma.creditCard.create({
      data: { name: "Sem compras", closingDay: 5, dueDay: 12 },
    });

    const markers = await loadCardCycleMarkers(NOW);

    expect(markers).toHaveLength(1);
    expect(markers[0].id).toBe(semCompras.id);
    expect(markers[0].elapsedPercent).toBe(93);
  });
});
