import { describe, expect, it } from "vitest";
import {
  MASKED_CURRENCY,
  formatCents,
  formatCentsValue,
  maskCurrencyText,
  parseAmountToCents,
} from "./money";

describe("formatCentsValue", () => {
  it("formata o valor sem o prefixo da moeda", () => {
    expect(formatCentsValue(123456).replace(/\u00a0/g, " ")).toBe("1.234,56");
    expect(formatCentsValue(0).replace(/\u00a0/g, " ")).toBe("0,00");
    expect(formatCentsValue(5)).toBe("0,05");
  });

  it("formatCents mantém o R$ para os totais", () => {
    expect(formatCents(123456).replace(/\u00a0/g, " ")).toBe("R$ 1.234,56");
  });
});

describe("maskCurrencyText", () => {
  const normalize = (text: string) => text.replace(/\u00a0/g, " ");

  it("troca um valor monetário isolado pela máscara", () => {
    expect(MASKED_CURRENCY).toBe("R$ ****");
    expect(normalize(maskCurrencyText(formatCents(123456)))).toBe("R$ ****");
  });

  it("mascara o espaço não separável do Intl", () => {
    const formatted = formatCents(123456);
    expect(formatted).toMatch(/\u00a0/);
    expect(maskCurrencyText(formatted)).toBe("R$ ****");
  });

  it("mascara cada valor quando há vários no mesmo texto", () => {
    expect(maskCurrencyText("R$ 1.000,00 / R$ 300,00")).toBe(
      "R$ **** / R$ ****",
    );
  });

  it("preserva o texto e a pontuação ao redor dos valores", () => {
    expect(
      maskCurrencyText(
        "Estourado em R$ 300,00. Pausa por dia R$ 30,00 por 10 dias restantes.",
      ),
    ).toBe("Estourado em R$ ****. Pausa por dia R$ **** por 10 dias restantes.");
  });

  it("não altera percentuais nem textos sem dinheiro", () => {
    expect(maskCurrencyText("42% da renda")).toBe("42% da renda");
    expect(maskCurrencyText("Dentro do ritmo")).toBe("Dentro do ritmo");
    expect(maskCurrencyText("")).toBe("");
  });

  it("mascara valores zero e centavos isolados", () => {
    expect(maskCurrencyText("R$ 0,00")).toBe("R$ ****");
    expect(maskCurrencyText("R$ 0,05")).toBe("R$ ****");
  });

  it("mascara valor negativo junto com o sinal", () => {
    expect(maskCurrencyText("-R$ 100,00")).toBe("R$ ****");
    expect(maskCurrencyText("Saldo -R$ 1.234,56 no mês")).toBe(
      "Saldo R$ **** no mês",
    );
  });

  it("é idempotente", () => {
    const once = maskCurrencyText("Estourado em R$ 300,00.");
    expect(maskCurrencyText(once)).toBe(once);
    expect(maskCurrencyText(MASKED_CURRENCY)).toBe(MASKED_CURRENCY);
  });
});

describe("parseAmountToCents", () => {
  it("converte pt-BR para centavos e rejeita inválidos", () => {
    expect(parseAmountToCents("1.234,56")).toBe(123456);
    expect(parseAmountToCents("12,34")).toBe(1234);
    expect(parseAmountToCents("0,00")).toBeNull();
    expect(parseAmountToCents("")).toBeNull();
    expect(parseAmountToCents("abc")).toBeNull();
    expect(parseAmountToCents("-1,00")).toBeNull();
  });
});
