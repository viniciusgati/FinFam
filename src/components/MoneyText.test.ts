import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MoneyText from "./MoneyText";
import ValuesVisibility, {
  ValuesVisibilityContext,
} from "./ValuesVisibility";

function render(raw: string, hidden: boolean | null = null): string {
  const money = createElement(
    MoneyText,
    { text: raw },
  );

  const element =
    hidden === null
      ? money
      : createElement(ValuesVisibility, null, money);

  return renderToStaticMarkup(element).replace(/\u00a0/g, " ");
}

describe("MoneyText (sem provider)", () => {
  it("mostra o texto real, preservando o comportamento anterior dos cards", () => {
    const html = render("R$ 5.000,00");

    expect(html).toContain("R$ 5.000,00");
    expect(html).not.toContain("R$ ****");
  });

  it("mantém textos sem dinheiro intactos", () => {
    const html = render("42% da renda");

    expect(html).toContain("42% da renda");
  });
});

describe("MoneyText (com ValuesVisibility)", () => {
  it("abre mascarado dentro do provider", () => {
    const html = render("R$ 5.000,00", true);

    expect(html).toContain('data-values-hidden="true"');
    expect(html).toContain("R$ ****");
    expect(html).not.toContain("R$ 5.000,00");
  });

  it("preserva texto e pontuação ao redor dos valores mascarados", () => {
    const html = render(
      "Estourado em R$ 300,00. Pausa por dia R$ 30,00 por 10 dias restantes.",
      true,
    );

    expect(html).toContain(
      "Estourado em R$ ****. Pausa por dia R$ **** por 10 dias restantes.",
    );
    expect(html).not.toContain("R$ 300,00");
    expect(html).not.toContain("R$ 30,00");
  });

  it("mantém textos sem dinheiro intactos dentro do provider", () => {
    const html = render("42% da renda", true);

    expect(html).toContain("42% da renda");
    expect(html).not.toContain("R$ ****");
  });
});

describe("MoneyText (valores revelados)", () => {
  it("mostra o valor real quando o contexto está com hidden=false", () => {
    const html = renderToStaticMarkup(
      createElement(
        ValuesVisibilityContext.Provider,
        { value: { hidden: false } },
        createElement(MoneyText, { text: "R$ 5.000,00" }),
      ),
    ).replace(/\u00a0/g, " ");

    expect(html).toContain("R$ 5.000,00");
    expect(html).not.toContain("R$ ****");
  });
});
