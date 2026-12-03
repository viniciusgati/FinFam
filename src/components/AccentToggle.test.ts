import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ACCENT_OPTIONS } from "@/lib/theme";
import AccentToggle from "./AccentToggle";

function render(): string {
  return renderToStaticMarkup(createElement(AccentToggle));
}

describe("AccentToggle (markup estático)", () => {
  it("oferece os quatro temas de acento em pt-BR com radios de mesmo nome", () => {
    const html = render();

    for (const option of ACCENT_OPTIONS) {
      expect(html).toContain(option.label);
      expect(html).toContain(`value="${option.value}"`);
    }
    expect(html.match(/type="radio"/g)?.length).toBe(ACCENT_OPTIONS.length);
    expect(html).toContain('name="accent"');
  });

  it("cada opção exibe a bolinha (swatch) com a cor primária clara do tema", () => {
    const html = render();

    for (const option of ACCENT_OPTIONS) {
      expect(html).toContain(`background-color:${option.swatch}`);
    }
  });

  it("no SSR nenhuma opção vem marcada (preferência só existe no cliente)", () => {
    const html = render();

    expect(html).not.toContain("checked");
  });

  it("fica dentro de um fieldset com legenda acessível", () => {
    const html = render();

    expect(html).toContain("<fieldset");
    expect(html).toContain('class="sr-only">Cor de destaque<');
  });
});
