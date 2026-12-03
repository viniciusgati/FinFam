import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Button from "./Button";

type ButtonProps = {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
  type?: "button" | "submit";
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  children: string;
};

// `children` é passado como argumento adicional (regra react/no-children-prop)
// e `ariaLabel` é traduzido para `aria-label` (React reclama de atributo ARIA
// em camelCase).
const ButtonForTest = Button as unknown as (
  props: Record<string, unknown>,
  children?: ReactNode,
) => ReactNode;

function render(props: ButtonProps): string {
  const { ariaLabel, children, ...rest } = props;
  return renderToStaticMarkup(
    createElement(
      ButtonForTest,
      { ...rest, "aria-label": ariaLabel },
      children,
    ) as ReactNode,
  );
}

describe("Button (markup estático)", () => {
  it("tem type=button por padrão (não submita formulário por engano)", () => {
    expect(render({ children: "Salvar" })).toContain('type="button"');
  });

  it("variante secondary (padrão): borda + fundo de superfície", () => {
    const html = render({ children: "Sair" });

    expect(html).toContain("border-border-strong");
    expect(html).toContain("bg-surface");
  });

  it("variante primary usa o destaque esmeralda", () => {
    const html = render({ variant: "primary", children: "Salvar" });

    expect(html).toContain("bg-emerald-600");
  });

  it("variante ghost não tem borda nem fundo", () => {
    const html = render({ variant: "ghost", children: "Cancelar" });

    expect(html).not.toContain("border-border-strong");
    expect(html).not.toContain(" bg-surface ");
  });

  it("tamanhos controlam o padding", () => {
    expect(render({ size: "sm", children: "Ok" })).toContain("px-2.5");
    expect(render({ size: "md", children: "Ok" })).toContain("px-3");
  });

  it("propaga disabled, aria-label, className e conteúdo", () => {
    const html = render({
      disabled: true,
      ariaLabel: "Sair da conta",
      className: "w-full",
      children: "Saindo...",
    });

    expect(html).toContain("disabled");
    expect(html).toContain('aria-label="Sair da conta"');
    expect(html).toContain("w-full");
    expect(html).toContain(">Saindo...<");
  });

  it("mantém o anel de foco visível", () => {
    const html = render({ children: "Ok" });

    expect(html).toContain("focus-visible:ring-2");
  });
});
