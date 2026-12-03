import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BrandMark from "./BrandMark";

function render(size?: number): string {
  return renderToStaticMarkup(createElement(BrandMark, { size }));
}

describe("BrandMark (markup estático)", () => {
  it("renderiza a moeda da família em 32×32 na cor do acento", () => {
    const html = render();

    expect(html).toContain('viewBox="0 0 32 32"');
    expect(html).toContain('fill="var(--color-primary)"');
    expect(html).toContain("<path");
  });

  it("desenha a moeda e o recorte da família num único path evenodd", () => {
    const html = render();

    // Mesmo path: moeda (círculo r=14) + pai/mãe (cabeça r=2.55 e ombros)
    // + filho (cabeça r=1.95 e ombros menores) — os recortes deixam o fundo
    // transparecer, então a marca funciona em qualquer tema.
    expect(html).toContain('fill-rule="evenodd"');
    expect(html).toContain("a14 14");
    expect(html).toContain("a2.55 2.55");
    expect(html).toContain("a1.95 1.95");
    expect((html.match(/M1[46]/g) ?? []).length).toBeGreaterThanOrEqual(1);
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
