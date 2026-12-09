import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ValuesVisibility from "./ValuesVisibility";

function render(children: React.ReactNode = createElement("p", null, "conteúdo")) {
  return renderToStaticMarkup(
    createElement(ValuesVisibility, null, children),
  );
}

describe("ValuesVisibility (renderização)", () => {
  it("abre oculto: wrapper com data-values-hidden=true", () => {
    const html = render();

    expect(html).toContain('data-values-hidden="true"');
  });

  it("renderiza o botão de olho acessível para mostrar os valores", () => {
    const html = render();

    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Mostrar valores"');
    expect(html).toContain('title="Mostrar valores"');
    expect(html).toContain('aria-pressed="false"');
  });

  it("renderiza os filhos abaixo da barra do botão", () => {
    const html = render();

    expect(html).toContain("conteúdo");
  });

  it("usa um SVG decorativo no botão", () => {
    const html = render();

    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
  });

  it("preserva o contêiner flex com gap do dashboard (regressão de layout)", () => {
    const html = render();
    const wrapper = html.match(/<div data-values-hidden="true"[^>]*>/)?.[0] ?? "";

    // O wrapper substitui o antigo fragmento do MonthNavigation como filho do
    // flex da página; sem estas classes o seletor de mês e as zonas perdem os
    // 24px de espaçamento entre si.
    expect(wrapper).toContain("flex");
    expect(wrapper).toContain("flex-col");
    expect(wrapper).toContain("gap-6");
    expect(wrapper).toContain("w-full");
  });
});
