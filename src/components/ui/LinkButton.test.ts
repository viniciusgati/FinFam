import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LinkButton from "./LinkButton";

function render(
  overrides: Partial<Parameters<typeof LinkButton>[0]> = {},
): string {
  const props = {
    href: "/gastos",
    children: "Registrar gastos",
    ...overrides,
  };
  return renderToStaticMarkup(createElement(LinkButton, props));
}

describe("LinkButton (âncora CTA com aparência do Button)", () => {
  it("renderiza um link primário com o texto e o destino informados", () => {
    const html = render();

    expect(html).toContain('href="/gastos"');
    expect(html).toContain(">Registrar gastos</a>");
    expect(html).toContain("bg-emerald-600");
    expect(html).toContain("rounded-lg");
    expect(html).toContain("focus-visible:ring-emerald-500");
  });

  it("tamanho lg para CTAs de tela cheia e md como padrão", () => {
    expect(render({ size: "lg" })).toContain("px-6 py-3");
    expect(render()).toContain("px-3 py-2");
  });

  it("variante secondary troca o fundo pelo padrão de contorno", () => {
    const html = render({ variant: "secondary" });

    expect(html).not.toContain("bg-emerald-600");
    expect(html).toContain("border-border-strong");
  });

  it("variante danger usa o token de status (sem vermelho cru)", () => {
    const html = render({ variant: "danger" });

    expect(html).toContain("bg-status-danger");
    expect(html).not.toContain("bg-red-600");
  });
});
