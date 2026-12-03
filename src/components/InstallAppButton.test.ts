import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import InstallAppButton from "./InstallAppButton";

describe("InstallAppButton (renderização)", () => {
  it("no servidor não renderiza nada: o botão só existe após hidratar com o sinal do navegador", () => {
    // Contrato de progressive enhancement: sem HTML no primeiro paint, a barra
    // do menu não muda de layout na hidratação.
    const html = renderToStaticMarkup(createElement(InstallAppButton));

    expect(html).toBe("");
  });
});
