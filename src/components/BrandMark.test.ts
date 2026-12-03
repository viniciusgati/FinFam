import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BrandMark from "./BrandMark";

function render(size?: number): string {
  return renderToStaticMarkup(createElement(BrandMark, { size }));
}

describe("BrandMark (markup estático)", () => {
  it("renderiza a moeda com coração em 32×32 na cor do acento", () => {
    const html = render();

    expect(html).toContain('viewBox="0 0 32 32"');
    expect(html).toContain('fill="var(--color-primary)"');
    expect(html).toContain("<path");
  });

  it("desenha a moeda e o coração num único path evenodd", () => {
    const html = render();

    // Moeda (círculo r=14) + coração recortado no centro (duas curvas
    // cúbicas formando o lobo) — o recorte deixa o fundo transparecer,
    // então a marca funciona em qualquer tema e fica legível até 16px.
    expect(html).toContain('fill-rule="evenodd"');
    expect(html).toContain("a14 14");
    expect(html).toContain("C11.1 19");
    expect(html).toContain("23.2");
  });

  it("é decorativa: aria-hidden e sem nome acessível próprio", () => {
    const html = render();

    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
    expect(html).not.toContain("role=");
  });

  it("aceita o tamanho em pixels", () => {
    expect(render(44)).toContain('width="44"');
    expect(render(44)).toContain('height="44"');
  });
});
