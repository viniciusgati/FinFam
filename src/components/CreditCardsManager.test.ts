import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import CreditCardsManager, {
  type CardPurchaseData,
  type CreditCardData,
} from "./CreditCardsManager";

// O extrato embute o painel de importação de fatura (InvoiceImportPanel),
// que usa `useRouter` para atualizar a página após confirmar.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const CARD: CreditCardData = {
  id: "c1",
  name: "Cartão principal",
  limitCents: 200000,
  closingDay: 20,
  dueDay: 5,
  color: null,
  active: true,
};

const PURCHASE: CardPurchaseData = {
  id: "p1",
  cardId: "c1",
  description: "Supermercado",
  amountCents: 60000,
  purchaseDate: "2026-11-08",
  category: "Alimentação",
  installmentNumber: 1,
  installmentsTotal: 1,
  card: {
    id: "c1",
    name: "Cartão principal",
    closingDay: 20,
    dueDay: 5,
  },
};

function readSource(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(relativePath, import.meta.url)),
    "utf8",
  );
}

function render(
  cards: CreditCardData[] = [CARD],
  referenceMonthKey = "2026-12",
  purchases: CardPurchaseData[] = [PURCHASE],
): string {
  return renderToStaticMarkup(
    createElement(CreditCardsManager, {
      initialCards: cards,
      initialPurchases: purchases,
      referenceMonthKey,
    }),
  ).replace(/\u00a0/g, " ");
}

describe("CreditCardsManager (limite disponível)", () => {
  it("exibe limite disponível = limite − fatura da competência (regressão #373)", () => {
    const html = render();

    expect(html).toContain("Limite R$ 2.000,00");
    expect(html).toContain("Limite disponível R$ 1.400,00");
  });

  it("sem limite cadastrado continua exibindo 'Sem limite'", () => {
    const html = render([{ ...CARD, limitCents: null }]);

    expect(html).toContain(" · Sem limite");
    expect(html).not.toContain("· Limite disponível");
  });

  it("competência sem parcelas mantém o limite integral disponível", () => {
    const html = render([CARD], "2026-11");

    expect(html).toContain("Limite disponível R$ 2.000,00");
  });
});

describe("CreditCardsManager — extrato por cartão por fatura", () => {
  // Nome antes de "Cartão principal" na ordem pt-BR: vira o cartão
  // selecionado por padrão (fallback do seletor).
  const CARD_B: CreditCardData = {
    id: "c2",
    name: "Banco Azul",
    limitCents: null,
    closingDay: 10,
    dueDay: 15,
    color: null,
    active: true,
  };

  // Fechamento 10, vencimento 15 > 10: compra em 12/2026 compete na própria
  // fatura de dezembro/2026.
  const PURCHASE_B: CardPurchaseData = {
    id: "p2",
    cardId: "c2",
    description: "Compra no outro cartão",
    amountCents: 90000,
    purchaseDate: "2026-12-05",
    category: "Casa",
    installmentNumber: 1,
    installmentsTotal: 1,
    card: { id: "c2", name: "Banco Azul", closingDay: 10, dueDay: 15 },
  };

  it("extrato mostra só as parcelas do cartão selecionado", () => {
    const html = render([CARD, CARD_B], "2026-12", [PURCHASE, PURCHASE_B]);

    expect(html).toContain("Extrato da fatura");
    expect(html).toContain("Compra no outro cartão");
    // A linha do outro cartão não pode vazar para o extrato em exibição.
    expect(html).not.toContain("Supermercado");
  });

  it("chips mostram a fatura de cada cartão no mês e o total do mês", () => {
    const html = render([CARD, CARD_B], "2026-12", [PURCHASE, PURCHASE_B]);

    expect(html).toContain("Cartão principal");
    expect(html).toContain("Banco Azul");
    expect(html).toContain("R$ 600,00");
    expect(html).toContain("R$ 900,00");
    expect(html).toContain("Total do mês");
    expect(html).toContain("R$ 1.500,00");
    expect(html).toContain("Total da fatura");
  });

  it("navegação por teclado é anunciada com atalhos e rótulos acessíveis", () => {
    const html = render();

    expect(html).toContain("←/→ troca o cartão · Shift+←/→ muda o mês");
    expect(html).toContain('aria-label="Mês anterior"');
    expect(html).toContain('aria-label="Próximo mês"');
  });

  it("fatura do cartão sem parcelas no mês exibe estado vazio e total zero", () => {
    const html = render([CARD], "2026-11");

    expect(html).toContain(
      "Nenhuma parcela deste cartão cai em novembro/2026",
    );
    expect(html).toContain("R$ 0,00");
  });

  it("exibe a linha de próximas parcelas do cartão selecionado", () => {
    const parcelada: CardPurchaseData = {
      id: "p3",
      cardId: "c1",
      description: "Notebook",
      amountCents: 60000,
      purchaseDate: "2026-12-10",
      category: "Eletrônicos",
      installmentNumber: 1,
      installmentsTotal: 3,
      card: { id: "c1", name: "Cartão principal", closingDay: 20, dueDay: 5 },
    };

    const html = render([CARD], "2026-12", [PURCHASE, parcelada]);

    expect(html).toContain("Próximas parcelas:");
    expect(html).toContain(
      "janeiro/2027 R$ 200,00 · fevereiro/2027 R$ 200,00 · março/2027 R$ 200,00",
    );
  });

  it("compras do cartão ficam em tabela compacta, com data dd/mm/aaaa e ações acessíveis", () => {
    const html = render();

    expect(html).toContain("<table");
    expect(html).toContain("Descrição");
    expect(html).toContain("Categoria");
    expect(html).toContain("Parcela");
    expect(html).toContain("08/11/2026");
    expect(html).not.toContain("2026-11-08");
    expect(html).toContain('aria-label="Editar compra: Supermercado"');
    expect(html).toContain('aria-label="Excluir compra: Supermercado"');
  });

  it("cartão inativo fica amarelado no seletor e no painel", () => {
    const html = render([
      CARD,
      { ...CARD, id: "c2", name: "Inativo", active: false, limitCents: null },
    ]);

    expect(html).toContain("bg-status-warn/10");
    expect(html).toContain("bg-status-warn/15 px-2 py-0.5");
    expect(html).toContain("inativo");
  });
});

describe("CreditCardsManager — cor do cartão (wiring dos riscos por cartão)", () => {
  // O formulário só renderiza aberto (`openForm === "card"`), que o render
  // estático não atinge: o wiring fica por fonte, como em item-table-wiring.
  const source = readSource("./CreditCardsManager.tsx");

  it("o formulário oferece a paleta fixa e a opção Automática", () => {
    expect(source).toContain('from "@/lib/card-cycle"');
    expect(source).toContain("CARD_COLOR_OPTIONS.map(");
    expect(source).toContain("Automática");
    // Cada swatch é um botão de paleta com rótulo acessível.
    expect(source).toContain('aria-label={`Cor ${option.label}`}');
  });

  it("o payload envia a cor escolhida; Automática envia null", () => {
    expect(source).toContain("color: cardColor === \"\" ? null : cardColor,");
  });

  it("editar cartão pré-carrega a cor cadastrada; reset volta para Automática", () => {
    expect(source).toContain("setCardColor(card.color ?? \"\")");
    expect(source).toContain("setCardColor(\"\");");
  });
});

describe("CreditCardsManager (fuso da competência)", () => {
  it("compra gravada à meia-noite UTC cai na fatura do dia certo (regressão: 02/12 em cartão que fecha dia 1)", () => {
    // O print do bug: compra de 02/12, cartão Fran (fechamento 1, vencimento
    // 13). O instante JSON `2026-12-02T00:00:00.000Z` lido no navegador BRT
    // virava 1º/12 e a regra de fechamento (1 ≤ 1) mandava a compra para a
    // fatura de DEZEMBRO — "Fatura de janeiro/2027" ficava R$ 0,00.
    const html = renderToStaticMarkup(
      createElement(CreditCardsManager, {
        initialCards: [
          {
            id: "fran",
            name: "Fran",
            limitCents: null,
            closingDay: 1,
            dueDay: 13,
            color: null,
            active: true,
          },
        ],
        initialPurchases: [
          {
            id: "p1",
            cardId: "fran",
            description: "itens crianca",
            amountCents: 10000,
            purchaseDate: "2026-12-02T00:00:00.000Z",
            category: "casa",
            installmentNumber: 1,
            installmentsTotal: 1,
            card: {
              id: "fran",
              name: "Fran",
              closingDay: 1,
              dueDay: 13,
            },
          },
        ],
        referenceMonthKey: "2027-01",
      }),
    ).replace(/\u00a0/g, " ");

    expect(html).toContain("Fatura de janeiro/2027");
    expect(html).toContain("itens crianca");
    expect(html).not.toContain(
      "Nenhuma parcela deste cartão cai em janeiro/2027",
    );
    expect(html).toContain("R$ 100,00");
  });
});
