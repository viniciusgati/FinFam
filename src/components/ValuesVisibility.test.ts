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
});
