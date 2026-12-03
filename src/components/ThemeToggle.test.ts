import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { THEME_OPTIONS } from "@/lib/theme";
import ThemeToggle from "./ThemeToggle";

function render(): string {
  return renderToStaticMarkup(createElement(ThemeToggle));
}

describe("ThemeToggle (markup estático)", () => {
  it("oferece as três opções em pt-BR com radios de mesmo nome", () => {
    const html = render();

    expect(html).toContain("Sistema");
    expect(html).toContain("Claro");
    expect(html).toContain("Escuro");
    expect(html.match(/type="radio"/g)?.length).toBe(3);
    expect(html).toContain('name="tema"');
    for (const option of THEME_OPTIONS) {
      expect(html).toContain(`value="${option.value}"`);
    }
  });

  it("no SSR nenhuma opção vem marcada (preferência só existe no cliente)", () => {
    const html = render();

    expect(html).not.toContain("checked");
  });

  it("fica dentro de um fieldset com legenda acessível", () => {
    const html = render();

    expect(html).toContain("<fieldset");
    expect(html).toContain('class="sr-only">Tema do app<');
  });
});
