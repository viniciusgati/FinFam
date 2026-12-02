import { describe, expect, it } from "vitest";
import { formatCents, formatCentsValue, parseAmountToCents } from "./money";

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
