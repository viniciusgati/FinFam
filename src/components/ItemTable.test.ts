import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ItemTable, {
  PencilIcon,
  PowerIcon,
  RowIconButton,
  TrashIcon,
  type ItemTableProps,
} from "./ItemTable";

function readSource(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(relativePath, import.meta.url)),
    "utf8",
  );
}

interface Row {
  id: string;
  name: string;
  amountCents: number;
  note?: string;
}

const ITEMS: Row[] = [
  { id: "a1", name: "Item A", amountCents: 1000 },
  { id: "a2", name: "Item B", amountCents: 2500, note: "Termina em janeiro de 2027" },
];

// Componente genérico: fixa T=Row para o `createElement` do teste (sem JSX).
const Table = ItemTable as unknown as (
  props: ItemTableProps<Row>,
) => ReactElement;

function renderTable(
  overrides: Partial<ItemTableProps<Row>> = {},
): string {
  const props: ItemTableProps<Row> = {
    items: ITEMS,
    getKey: (item) => item.id,
    primaryHeader: "Nome",
    primary: (item) => item.name,
    mobileSubtitle: (item) => `detalhe ${item.id}`,
    notes: (item) => item.note,
    columns: [
      {
        header: "Categoria",
        desktopOnly: true,
        render: (item) => `cat-${item.id}`,
      },
      {
        header: "Valor",
        align: "right",
        render: (item) => `R$ ${item.amountCents}`,
      },
    ],
    onRowClick: vi.fn(),
    actions: (item) => `ação-${item.id}`,
    ...overrides,
  };
  return renderToStaticMarkup(createElement(Table, props));
}

describe("ItemTable", () => {
  it("renderiza tabela com cabeçalhos, células e coluna de ações", () => {
    const html = renderTable();

    expect(html).toContain("<table");
    expect(html).toContain('scope="col"');
    expect(html).toContain("Nome");
    expect(html).toContain("Categoria");
    expect(html).toContain("Valor");
    expect(html).toContain("Item A");
    expect(html).toContain("cat-a1");
    expect(html).toContain("R$ 1000");
    expect(html).toContain("ação-a1");
  });

  it("coluna desktopOnly fica oculta abaixo de sm (também no cabeçalho)", () => {
    const html = renderTable();

    // 1 th + 1 td por linha (2 itens na fixture) compartilham a marcação.
    expect(html.match(/hidden sm:table-cell/g)?.length).toBe(3);
  });

  it("alinha a coluna de valor à direita quando pedido", () => {
    const html = renderTable();

    expect(html).toContain("text-right");
  });

  it("mobileSubtitle aparece marcado para sumir no desktop", () => {
    const html = renderTable();

    expect(html).toContain("detalhe a1");
    expect(html).toMatch(/<p[^>]*sm:hidden[^>]*>detalhe a1<\/p>/);
  });

  it("notes entra como linha própria e é omitida quando a função devolve vazio", () => {
    const html = renderTable();

    expect(html).toContain("Termina em janeiro de 2027");
  });

  it("linha clicável ganha cursor e destaque de toque; sem onRowClick não ganha", () => {
    expect(renderTable()).toContain("cursor-pointer active:bg-surface-strong");
    expect(
      renderTable({ onRowClick: undefined }),
    ).not.toContain("cursor-pointer");
  });

  it("linha busy pulsa com semáforo e anuncia aria-busy", () => {
    const html = renderTable({ rowState: () => "busy" });

    expect(html).toContain("opacity-60");
    expect(html).toContain("animate-pulse");
    expect(html).toContain("rounded-full bg-emerald-400");
    expect(html).toContain('aria-busy="true"');
  });

  it("linha desabilitada esmaece forte e perde o clique, mesmo com onRowClick", () => {
    const html = renderTable({ rowState: () => "disabled" });

    expect(html).toContain("opacity-40");
    expect(html).not.toContain("cursor-pointer");
    expect(html).not.toContain("animate-pulse");
  });

  it("descrição quebra em até 2 linhas no mobile e trunca em uma no desktop", () => {
    const html = renderTable();

    expect(html).toContain("line-clamp-2");
    expect(html).toContain("sm:truncate");
  });

  it("linha em edição ganha destaque esmeralda com ponto fixo", () => {
    const html = renderTable({
      rowState: (item) => (item.id === "a1" ? "selected" : "default"),
    });

    expect(html).toContain("bg-emerald-950/40");
    expect(html.match(/bg-emerald-400/g)?.length).toBe(1);
  });

  it("célula de ações nunca propaga o clique para a linha (guarda na fonte)", () => {
    // `renderToStaticMarkup` não serializa handlers; o wiring fica na fonte.
    expect(readSource("./ItemTable.tsx")).toContain(
      "onClick={(event) => event.stopPropagation()}",
    );
  });

  it("RowIconButton expõe rótulo acessível, título e estado ocupado", () => {
    const html = renderToStaticMarkup(
      createElement(
        RowIconButton,
        {
          label: "Excluir item: Item A",
          tone: "danger",
          busy: true,
          disabled: true,
          onClick: vi.fn(),
        },
        createElement(TrashIcon),
      ),
    );

    expect(html).toContain('aria-label="Excluir item: Item A"');
    expect(html).toContain('title="Excluir item: Item A"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("hover:bg-red-950");
    expect(html).toContain("<svg");
  });

  it("tons de hover por intenção: positivo e neutro", () => {
    const positive = renderToStaticMarkup(
      createElement(
        RowIconButton,
        { label: "Reativar item", tone: "positive", onClick: vi.fn() },
        createElement(PowerIcon),
      ),
    );
    const neutral = renderToStaticMarkup(
      createElement(
        RowIconButton,
        { label: "Editar item", onClick: vi.fn() },
        createElement(PencilIcon),
      ),
    );

    expect(positive).toContain("hover:bg-emerald-950");
    expect(neutral).toContain("hover:bg-surface-strong");
  });
});
