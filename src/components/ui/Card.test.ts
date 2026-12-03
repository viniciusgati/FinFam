import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Card from "./Card";

type CardProps = {
  variant?: "surface" | "raised" | "flat";
  as?: "div" | "section";
  ariaLabel?: string;
  className?: string;
};

// `children` é passado como argumento adicional (regra react/no-children-prop).
const CardForTest = Card as unknown as (
  props: CardProps,
  children?: ReactNode,
) => ReactNode;

function render(
  props: CardProps = {},
  children: ReactNode = "conteúdo",
): string {
  return renderToStaticMarkup(
    createElement(CardForTest, props, children) as ReactNode,
  );
}

describe("Card (markup estático)", () => {
  it("variante surface (padrão): borda, fundo e padding consistentes", () => {
    const html = render();

    expect(html).toContain("rounded-2xl");
    expect(html).toContain("border-border");
    expect(html).toContain("bg-surface");
    expect(html).toContain("p-5");
    expect(html).toContain("sm:p-6");
  });

  it("variante raised usa fundo elevado", () => {
    const html = render({ variant: "raised" });

    expect(html).toContain("bg-surface-raised");
  });

  it("variante flat não tem borda nem fundo", () => {
    const html = render({ variant: "flat" });

    expect(html).not.toContain("border-border");
    expect(html).not.toContain("bg-surface");
    expect(html).toContain("bg-transparent");
  });

  it("renderiza <section> por padrão e <div> quando as=\"div\"", () => {
    expect(render().startsWith("<section")).toBe(true);
    expect(render({ as: "div" }).startsWith("<div")).toBe(true);
  });

  it("propaga aria-label para o elemento", () => {
    const html = render({ ariaLabel: "Pode gastar por dia" });

    expect(html).toContain('aria-label="Pode gastar por dia"');
  });

  it("acrescenta a className recebida", () => {
    const html = render({ className: "flex flex-col items-center" });

    expect(html).toContain("flex flex-col items-center");
  });

  it("renderiza o conteúdo recebido", () => {
    expect(render({}, "R$ 125,00")).toContain("R$ 125,00");
  });
});
