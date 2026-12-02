import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIME_ZONE,
  familyMidnight,
  normalizeBusinessDateField,
  resolveTimeZone,
  zonedDateParts,
  zonedTimeToUtc,
} from "./time";

describe("resolveTimeZone", () => {
  it("usa America/Sao_Paulo por default", () => {
    expect(resolveTimeZone({})).toBe(DEFAULT_TIME_ZONE);
  });

  it("respeita FINFAM_TIME_ZONE válido", () => {
    expect(resolveTimeZone({ FINFAM_TIME_ZONE: "America/Manaus" })).toBe(
      "America/Manaus",
    );
  });

  it("cai no default para valor vazio ou inválido", () => {
    expect(resolveTimeZone({ FINFAM_TIME_ZONE: "   " })).toBe(DEFAULT_TIME_ZONE);
    expect(resolveTimeZone({ FINFAM_TIME_ZONE: "Marte/Olympus" })).toBe(
      DEFAULT_TIME_ZONE,
    );
  });
});

describe("zonedDateParts", () => {
  it("converte para o calendário do fuso (mês 0-based)", () => {
    expect(
      zonedDateParts(new Date("2026-11-01T02:30:00Z"), "America/Sao_Paulo"),
    ).toEqual({ year: 2026, month: 10, day: 31 });
  });

  it("vira o mês à meia-noite do Brasil", () => {
    expect(
      zonedDateParts(new Date("2026-11-01T03:00:00Z"), "America/Sao_Paulo"),
    ).toEqual({ year: 2026, month: 11, day: 1 });
  });
});

describe("zonedTimeToUtc", () => {
  it("converte meia-noite brasileira para o instante UTC correto", () => {
    expect(
      zonedTimeToUtc(2026, 11, 1, "America/Sao_Paulo").toISOString(),
    ).toBe("2026-11-01T03:00:00.000Z");
  });

  it("faz round-trip com zonedDateParts", () => {
    const instant = zonedTimeToUtc(2026, 1, 15, DEFAULT_TIME_ZONE);
    expect(zonedDateParts(instant, DEFAULT_TIME_ZONE)).toEqual({
      year: 2026,
      month: 1,
      day: 15,
    });
  });
});

describe("familyMidnight", () => {
  it("string com hora sem fuso usa o dia da própria string (payload do navegador)", () => {
    // Parse local (ex.: z.coerce.date() num servidor UTC) geraria o mesmo
    // instante que o navegador BRT leria como 1º/12 — o dia da string evita isso.
    expect(familyMidnight("2026-12-02T00:00:00")?.toISOString()).toBe(
      "2026-12-02T03:00:00.000Z",
    );
    expect(familyMidnight("2026-12-02")?.toISOString()).toBe(
      "2026-12-02T03:00:00.000Z",
    );
  });

  it("instante gravado usa os partes UTC (data de negócio preservada)", () => {
    // Legado gravado por servidor UTC: 2026-12-02T00:00:00Z → meia-noite BRT
    // do dia 2 (e não 1º/12, que seria a leitura local no navegador).
    expect(familyMidnight(new Date("2026-12-02T00:00:00.000Z"))?.toISOString()).toBe(
      "2026-12-02T03:00:00.000Z",
    );
    // Já gravado como meia-noite da família: idempotente.
    expect(familyMidnight(new Date("2026-12-02T03:00:00.000Z"))?.toISOString()).toBe(
      "2026-12-02T03:00:00.000Z",
    );
  });

  it("inválido/ausente devolve null (schema responde 400)", () => {
    expect(familyMidnight(null)).toBeNull();
    expect(familyMidnight(undefined)).toBeNull();
    expect(familyMidnight("abc")).toBeNull();
    expect(familyMidnight(new Date("not-a-date"))).toBeNull();
  });
});

describe("normalizeBusinessDateField", () => {
  it("substitui o campo pela meia-noite da família", () => {
    const body: Record<string, unknown> = {
      purchaseDate: "2026-12-02T00:00:00",
      description: "itens crianca",
    };
    normalizeBusinessDateField(body, "purchaseDate");
    expect((body.purchaseDate as Date).toISOString()).toBe(
      "2026-12-02T03:00:00.000Z",
    );
    expect(body.description).toBe("itens crianca");
  });

  it("preserva campos ausentes/nulos/inválidos para o schema tratar", () => {
    const absent: Record<string, unknown> = {};
    normalizeBusinessDateField(absent, "purchaseDate");
    expect(absent).toEqual({});

    const nulled: Record<string, unknown> = { date: null };
    normalizeBusinessDateField(nulled, "date");
    expect(nulled.date).toBeNull();

    const invalid: Record<string, unknown> = { date: "sem-data" };
    normalizeBusinessDateField(invalid, "date");
    expect(invalid.date).toBe("sem-data");

    normalizeBusinessDateField(null, "date");
    normalizeBusinessDateField("string", "date");
  });
});
