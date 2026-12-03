import { describe, expect, it } from "vitest";
import {
  cardPurchaseCreateSchema,
  cardPurchaseUpdateSchema,
  creditCardCreateSchema,
  creditCardUpdateSchema,
  invoiceSetTotalSchema,
  reserveSnapshotSchema,
  settingsUpdateSchema,
} from "./validation";

const validCard = {
  name: "Nubank",
  closingDay: 20,
  dueDay: 5,
};

const validPurchase = {
  cardId: "card-1",
  description: "Notebook",
  amountCents: 300000,
  purchaseDate: "2026-11-15",
  installmentNumber: 1,
  installmentsTotal: 3,
};

describe("creditCardCreateSchema", () => {
  it("aceita cartão válido e aplica active=true por padrão", () => {
    const parsed = creditCardCreateSchema.safeParse(validCard);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.active).toBe(true);
      expect(parsed.data.limitCents).toBeUndefined();
    }
  });

  it("aceita limite positivo e limite nulo", () => {
    expect(
      creditCardCreateSchema.safeParse({ ...validCard, limitCents: 500000 })
        .success,
    ).toBe(true);
    expect(
      creditCardCreateSchema.safeParse({ ...validCard, limitCents: null }).success,
    ).toBe(true);
  });

  it("rejeita nome vazio, limite não positivo e dias fora de 1–31", () => {
    expect(creditCardCreateSchema.safeParse({ ...validCard, name: "  " }).success).toBe(
      false,
    );
    expect(
      creditCardCreateSchema.safeParse({ ...validCard, limitCents: 0 }).success,
    ).toBe(false);
    expect(
      creditCardCreateSchema.safeParse({ ...validCard, closingDay: 0 }).success,
    ).toBe(false);
    expect(
      creditCardCreateSchema.safeParse({ ...validCard, dueDay: 32 }).success,
    ).toBe(false);
  });

  it("aceita cor hex (#rrggbb) normalizada em minúsculas, nula e ausente", () => {
    const parsed = creditCardCreateSchema.safeParse({
      ...validCard,
      color: "#7C3AED",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.color).toBe("#7c3aed");

    expect(
      creditCardCreateSchema.safeParse({ ...validCard, color: null }).success,
    ).toBe(true);
    expect(
      creditCardCreateSchema.safeParse(validCard).data?.color,
    ).toBeUndefined();
  });

  it("rejeita cor fora do padrão #rrggbb", () => {
    expect(
      creditCardCreateSchema.safeParse({ ...validCard, color: "red" }).success,
    ).toBe(false);
    expect(
      creditCardCreateSchema.safeParse({ ...validCard, color: "#fff" }).success,
    ).toBe(false);
    expect(
      creditCardCreateSchema.safeParse({ ...validCard, color: "#12345" })
        .success,
    ).toBe(false);
  });
});

describe("creditCardUpdateSchema", () => {
  it("aceita edição parcial", () => {
    expect(creditCardUpdateSchema.safeParse({ active: false }).success).toBe(true);
    expect(creditCardUpdateSchema.safeParse({ closingDay: 15 }).success).toBe(true);
    expect(creditCardUpdateSchema.safeParse({ color: "#16A34A" }).success).toBe(
      true,
    );
  });

  it("rejeita dia inválido em edição parcial", () => {
    expect(creditCardUpdateSchema.safeParse({ closingDay: 40 }).success).toBe(false);
  });

  it("rejeita cor inválida em edição parcial", () => {
    expect(creditCardUpdateSchema.safeParse({ color: "#47556" }).success).toBe(
      false,
    );
  });
});

describe("cardPurchaseCreateSchema", () => {
  it("aceita compra válida convertendo purchaseDate em Date", () => {
    const parsed = cardPurchaseCreateSchema.safeParse(validPurchase);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.purchaseDate).toBeInstanceOf(Date);
    }
  });

  it("rejeita cardId/descrição vazios, valor ≤ 0 e data ausente", () => {
    expect(
      cardPurchaseCreateSchema.safeParse({ ...validPurchase, cardId: "" }).success,
    ).toBe(false);
    expect(
      cardPurchaseCreateSchema.safeParse({ ...validPurchase, description: "   " })
        .success,
    ).toBe(false);
    expect(
      cardPurchaseCreateSchema.safeParse({ ...validPurchase, amountCents: 0 })
        .success,
    ).toBe(false);
    expect(
      cardPurchaseCreateSchema.safeParse({ ...validPurchase, purchaseDate: "  " })
        .success,
    ).toBe(false);
  });

  it("rejeita parcela maior que o total e parcelas abaixo de 1", () => {
    expect(
      cardPurchaseCreateSchema.safeParse({
        ...validPurchase,
        installmentNumber: 4,
        installmentsTotal: 3,
      }).success,
    ).toBe(false);
    expect(
      cardPurchaseCreateSchema.safeParse({
        ...validPurchase,
        installmentNumber: 0,
      }).success,
    ).toBe(false);
    expect(
      cardPurchaseCreateSchema.safeParse({
        ...validPurchase,
        installmentsTotal: 0,
      }).success,
    ).toBe(false);
  });

  it("aceita 120 parcelas e rejeita 121 com mensagem pt-BR", () => {
    expect(
      cardPurchaseCreateSchema.safeParse({
        ...validPurchase,
        installmentNumber: 1,
        installmentsTotal: 120,
      }).success,
    ).toBe(true);

    const parsed = cardPurchaseCreateSchema.safeParse({
      ...validPurchase,
      installmentNumber: 1,
      installmentsTotal: 121,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toBe(
        "O total de parcelas deve ser no máximo 120",
      );
    }
  });
});

describe("cardPurchaseUpdateSchema", () => {
  it("aceita edição parcial", () => {
    expect(
      cardPurchaseUpdateSchema.safeParse({ description: "Mouse" }).success,
    ).toBe(true);
  });

  it("rejeita parcela > total no próprio payload", () => {
    expect(
      cardPurchaseUpdateSchema.safeParse({
        installmentNumber: 5,
        installmentsTotal: 2,
      }).success,
    ).toBe(false);
  });

  it("aceita 120 parcelas e rejeita 121 com mensagem pt-BR", () => {
    expect(
      cardPurchaseUpdateSchema.safeParse({ installmentsTotal: 120 }).success,
    ).toBe(true);

    const parsed = cardPurchaseUpdateSchema.safeParse({ installmentsTotal: 121 });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toBe(
        "O total de parcelas deve ser no máximo 120",
      );
    }
  });
});

describe("invoiceSetTotalSchema", () => {
  const validInput = { cardId: "card-1", monthKey: "2026-03", totalCents: 75000 };

  it("aceita payload válido", () => {
    expect(invoiceSetTotalSchema.safeParse(validInput).success).toBe(true);
  });

  it("rejeita cardId vazio, monthKey inválido e totalCents <= 0", () => {
    expect(
      invoiceSetTotalSchema.safeParse({ ...validInput, cardId: "  " }).success,
    ).toBe(false);
    expect(
      invoiceSetTotalSchema.safeParse({ ...validInput, monthKey: "2026-13" })
        .success,
    ).toBe(false);
    expect(
      invoiceSetTotalSchema.safeParse({ ...validInput, totalCents: 0 }).success,
    ).toBe(false);
    expect(
      invoiceSetTotalSchema.safeParse({ ...validInput, totalCents: 1.5 }).success,
    ).toBe(false);
  });
});

describe("settingsUpdateSchema", () => {
  it("aceita cycleStartDay sozinho (meta omitida)", () => {
    expect(settingsUpdateSchema.safeParse({ cycleStartDay: 1 }).success).toBe(
      true,
    );
  });

  it("aceita meta inteira >= 0 e null", () => {
    expect(
      settingsUpdateSchema.safeParse({
        cycleStartDay: 10,
        savingsGoalCents: 50000,
      }).success,
    ).toBe(true);
    expect(
      settingsUpdateSchema.safeParse({
        cycleStartDay: 10,
        savingsGoalCents: 0,
      }).success,
    ).toBe(true);
    expect(
      settingsUpdateSchema.safeParse({
        cycleStartDay: 10,
        savingsGoalCents: null,
      }).success,
    ).toBe(true);
  });

  it("rejeita meta negativa com mensagem pt-BR", () => {
    const parsed = settingsUpdateSchema.safeParse({
      cycleStartDay: 1,
      savingsGoalCents: -1,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toBe(
        "Meta de economia deve ser maior ou igual a zero",
      );
    }
  });

  it("aceita consumptionMode INCOME/VARIABLE_BUDGET e omissão", () => {
    expect(settingsUpdateSchema.safeParse({ cycleStartDay: 1 }).success).toBe(
      true,
    );
    for (const consumptionMode of ["INCOME", "VARIABLE_BUDGET"]) {
      expect(
        settingsUpdateSchema.safeParse({ cycleStartDay: 1, consumptionMode })
          .success,
      ).toBe(true);
    }
  });

  it("rejeita consumptionMode fora do enum com mensagem pt-BR", () => {
    const parsed = settingsUpdateSchema.safeParse({
      cycleStartDay: 1,
      consumptionMode: "SAVINGS",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toBe("Modo de consumo inválido");
    }
  });

  it("rejeita meta fracionária e string", () => {
    expect(
      settingsUpdateSchema.safeParse({
        cycleStartDay: 1,
        savingsGoalCents: 100.5,
      }).success,
    ).toBe(false);
    expect(
      settingsUpdateSchema.safeParse({
        cycleStartDay: 1,
        savingsGoalCents: "100",
      }).success,
    ).toBe(false);
  });
});

describe("reserveSnapshotSchema", () => {
  it("aceita mês válido e saldo zero", () => {
    expect(
      reserveSnapshotSchema.safeParse({
        monthKey: "2026-11",
        amountCents: 0,
      }).success,
    ).toBe(true);
  });

  it("aceita saldo positivo com observação", () => {
    const parsed = reserveSnapshotSchema.safeParse({
      monthKey: "2026-11",
      amountCents: 160000,
      note: "Conta poupança",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejeita mês inválido, saldo negativo, fracionário e string", () => {
    expect(
      reserveSnapshotSchema.safeParse({
        monthKey: "2026-13",
        amountCents: 1000,
      }).success,
    ).toBe(false);
    expect(
      reserveSnapshotSchema.safeParse({
        monthKey: "2026-11",
        amountCents: -1,
      }).success,
    ).toBe(false);
    expect(
      reserveSnapshotSchema.safeParse({
        monthKey: "2026-11",
        amountCents: 100.5,
      }).success,
    ).toBe(false);
    expect(
      reserveSnapshotSchema.safeParse({
        monthKey: "2026-11",
        amountCents: "100",
      }).success,
    ).toBe(false);
  });
});
