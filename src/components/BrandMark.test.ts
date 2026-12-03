import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BrandMark from "./BrandMark";

function render(size?: number): string {
  return renderToStaticMarkup(createElement(BrandMark, { size }));
}

describe("BrandMark (markup estático)", () => {
  it("renderiza o monograma 32×32 com ladrilho primário e F em contraste", () => {
    const html = render();

    expect(html).toContain('viewBox="0 0 32 32"');
    expect(html).toContain('fill="var(--color-primary)"');
    expect(html).toContain('stroke="var(--color-primary-contrast)"');
    expect(html).toContain("<path");
  });

  it("é decorativo: aria-hidden e sem nome acessível próprio", () => {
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
