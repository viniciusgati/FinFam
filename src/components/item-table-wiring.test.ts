import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import ExtraIncomesManager, {
  type VariableIncomeDTO,
} from "./ExtraIncomesManager";
import FixedItemsManager, { type FixedItem } from "./FixedItemsManager";
import GastosManager, { type ExpenseDTO } from "./GastosManager";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));

function readSource(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(relativePath, import.meta.url)),
    "utf8",
  );
}

const FIXED_ITEM: FixedItem = {
  id: "f1",
  name: "Aluguel",
  amountCents: 150000,
  dueDay: 5,
  category: "Moradia",
  active: true,
};

const INCOME: VariableIncomeDTO = {
  id: "i1",
  description: "Venda da bike",
  amountCents: 50000,
  date: "2026-12-01",
  createdAt: "2026-12-01T10:00:00Z",
};

const EXPENSE: ExpenseDTO = {
  id: "e1",
  description: "Mercado",
  amountCents: 12000,
  date: "2026-12-05",
  category: "Alimentação",
  paymentMethod: "CREDIT",
  paid: false,
  creditCardId: null,
  createdAt: "2026-12-05T10:00:00Z",
};

const MONTH_OPTIONS = [
  { value: "2026-12", label: "dezembro de 2026" },
];

function renderFixed(): string {
  return renderToStaticMarkup(
    createElement(FixedItemsManager, {
      endpoint: "/api/fixed-expenses",
      title: "Saídas fixas",
      dayField: "dueDay",
      dayLabel: "Dia de vencimento",
      dayVerb: "vence",
      showCategory: true,
      emptyMessage: "Nenhuma saída fixa cadastrada.",
      ctaLabel: "Adicionar saída fixa",
      savedMessage: "Saída fixa salva",
      deactivatedMessage: "Saída fixa desativada",
      reactivatedMessage: "Saída fixa reativada",
      fallbackErrorMessage: "Não foi possível salvar.",
      initialItems: [FIXED_ITEM],
      categorySuggestions: [],
    }),
  ).replace(/\u00a0/g, " ");
}

function renderIncomes(): string {
  return renderToStaticMarkup(
    createElement(ExtraIncomesManager, {
      mes: "2026-12",
      today: "2026-12-02",
      currentMes: "2026-12",
      monthOptions: MONTH_OPTIONS,
      initialIncomes: [INCOME],
    }),
  ).replace(/\u00a0/g, " ");
}

function renderGastos(): string {
  return renderToStaticMarkup(
    createElement(GastosManager, {
      mes: "2026-12",
      today: "2026-12-02",
      currentMes: "2026-12",
      monthOptions: MONTH_OPTIONS,
      initialExpenses: [EXPENSE],
      categorySuggestions: [],
    }),
  ).replace(/\u00a0/g, " ");
}

describe("tabelas de itens nas telas de listagem", () => {
  it("saídas fixas: tabela com dia, valor compacto e ações acessíveis", () => {
    const html = renderFixed();

    expect(html).toContain("<table");
    expect(html).toContain("Aluguel");
    expect(html).toContain("vence dia 5");
    expect(html).toContain("1.500,00");
    expect(html).not.toContain("R$ 1.500,00");
    expect(html).toContain("rounded-full bg-emerald-400");
    expect(html).toContain('aria-label="Editar item: Aluguel"');
    expect(html).toContain('aria-label="Desativar item: Aluguel"');
  });

  it("item fixo inativo fica amarelado (tinta + nome + badge) com semáforo âmbar", () => {
    const html = renderToStaticMarkup(
      createElement(FixedItemsManager, {
        endpoint: "/api/fixed-expenses",
        title: "Saídas fixas",
        dayField: "dueDay",
        dayLabel: "Dia de vencimento",
        dayVerb: "vence",
        showCategory: true,
        emptyMessage: "Nenhuma saída fixa cadastrada.",
        ctaLabel: "Adicionar saída fixa",
        savedMessage: "Saída fixa salva",
        deactivatedMessage: "Saída fixa desativada",
        reactivatedMessage: "Saída fixa reativada",
        fallbackErrorMessage: "Não foi possível salvar.",
        initialItems: [
          FIXED_ITEM,
          { ...FIXED_ITEM, id: "f3", name: "Streaming", active: false },
        ],
        categorySuggestions: [],
      }),
    ).replace(/\u00a0/g, " ");

    expect(html).toContain("bg-status-warn/10");
    expect(html).toContain("inativa");
    expect(html).toContain("rounded-full bg-amber-400");
    expect(html).toContain('aria-label="Reativar item: Streaming"');
  });

  it("entradas fixas reutilizam o mesmo padrão (dayField receiveDay)", () => {
    const html = renderToStaticMarkup(
      createElement(FixedItemsManager, {
        endpoint: "/api/incomes",
        title: "Entradas fixas",
        dayField: "receiveDay",
        dayLabel: "Dia de recebimento",
        dayVerb: "recebe",
        showCategory: false,
        emptyMessage: "Nenhuma entrada fixa cadastrada.",
        ctaLabel: "Adicionar entrada fixa",
        savedMessage: "Entrada fixa salva",
        deactivatedMessage: "Entrada fixa desativada",
        reactivatedMessage: "Entrada fixa reativada",
        fallbackErrorMessage: "Não foi possível salvar.",
        initialItems: [
          { ...FIXED_ITEM, id: "f2", name: "Salário", receiveDay: 5 },
        ],
        categorySuggestions: [],
      }),
    ).replace(/\u00a0/g, " ");

    expect(html).toContain("<table");
    expect(html).toContain("recebe dia 5");
    expect(html).not.toContain("Categoria</th>");
  });

  it("entradas avulsas: tabela com data e valor compacto em verde", () => {
    const html = renderIncomes();

    expect(html).toContain("<table");
    expect(html).toContain("Venda da bike");
    expect(html).toContain("01/12/2026");
    expect(html).toContain("+ 500,00");
    expect(html).not.toContain("+ R$ 500,00");
    expect(html).toContain('aria-label="Excluir entrada: Venda da bike"');
  });

  it("gastos avulsos: tabela com status, cartão sinalizado e marcar como pago", () => {
    const html = renderGastos();

    expect(html).toContain("<table");
    expect(html).toContain("Mercado");
    expect(html).toContain("05/12/2026");
    expect(html).toContain("Em aberto");
    expect(html).toContain("120,00");
    expect(html).toContain("Marcar como pago");
    expect(html).toContain("Cartão — não conta no orçamento");
    expect(html).toContain("rounded-full bg-amber-400");
    expect(html).toContain('aria-label="Editar gasto: Mercado"');
    expect(html).toContain('aria-label="Excluir gasto: Mercado"');
  });

  it("gasto pago não mostra o botão de marcar como pago e sinaliza verde", () => {
    const html = renderToStaticMarkup(
      createElement(GastosManager, {
        mes: "2026-12",
        today: "2026-12-02",
        currentMes: "2026-12",
        monthOptions: MONTH_OPTIONS,
        initialExpenses: [{ ...EXPENSE, id: "e2", paid: true }],
        categorySuggestions: [],
      }),
    );

    expect(html).not.toContain("Marcar como pago");
    expect(html).toContain("rounded-full bg-emerald-400");
  });

  it("editar pela linha não rola a tela; pelo lápis sim (regressão mobile)", () => {
    // Sintoma: tocar na linha no celular jogava a viewport até o formulário.
    // Agora só a ação explícita (lápis) passa scrollToForm=true.
    const gastos = readSource("./GastosManager.tsx");
    expect(gastos).toContain(
      "function handleEdit(expense: ExpenseDTO, scrollToForm = false)",
    );
    expect(gastos).toContain("if (scrollToForm) {");
    expect(gastos).toContain("handleEdit(expense, true)");

    const fixed = readSource("./FixedItemsManager.tsx");
    expect(fixed).toContain(
      "function startEdit(item: FixedItem, scrollToForm = false)",
    );
    expect(fixed).toContain("startEdit(item, true)");
  });

  it("abrir compra pela linha não rola até o formulário (regressão mobile)", () => {
    const source = readSource("./CreditCardsManager.tsx");

    expect(source).toContain(
      'function startEditPurchase(\n    purchase: CardPurchaseData,\n    intent: "explicit" | "row" = "explicit",\n  )',
    );
    expect(source).toContain('startEditPurchase(purchase, "row")');
    expect(source).toContain("const explicit = formIntentRef.current === \"explicit\";");
  });
});
