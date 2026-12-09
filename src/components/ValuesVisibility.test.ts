import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MoneyText from "./MoneyText";
import ValuesVisibility, { ValuesVisibilityPanel } from "./ValuesVisibility";

function render(children: ReactNode = createElement("p", null, "conteúdo")) {
  return renderToStaticMarkup(
    createElement(ValuesVisibility, null, children),
  );
}

function renderPanel(
  hidden: boolean,
  children: ReactNode = createElement("p", null, "conteúdo"),
) {
  const props = { hidden, onToggle: () => {}, children };

  return renderToStaticMarkup(createElement(ValuesVisibilityPanel, props));
}

function readSource(): string {
  return readFileSync(
    fileURLToPath(new URL("./ValuesVisibility.tsx", import.meta.url)),
    "utf8",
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

  it("renderiza o ícone de olho aberto quando oculto", () => {
    const html = render();

    expect(html).toContain('data-icon="eye"');
    expect(html).not.toContain('data-icon="eye-off"');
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

describe("ValuesVisibility (revelado)", () => {
  const html = renderPanel(false);

  it("marca o wrapper como revelado e alterna os rótulos e aria-pressed", () => {
    expect(html).toContain('data-values-hidden="false"');
    expect(html).toContain('aria-label="Ocultar valores"');
    expect(html).toContain('title="Ocultar valores"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toContain("Mostrar valores");
  });

  it("troca o ícone para olho cortado", () => {
    expect(html).toContain('data-icon="eye-off"');
    expect(html).not.toContain('data-icon="eye"');
  });

  it("mostra o valor real dos filhos via contexto no estado revelado", () => {
    const revealed = renderPanel(
      false,
      createElement(MoneyText, { text: "R$ 5.000,00" }),
    ).replace(/\u00a0/g, " ");

    expect(revealed).toContain("R$ 5.000,00");
    expect(revealed).not.toContain("R$ ****");
    expect(revealed).toContain('data-values-hidden="false"');
  });

  it("continua mascarando os filhos via contexto no estado oculto", () => {
    const masked = renderPanel(
      true,
      createElement(MoneyText, { text: "R$ 5.000,00" }),
    ).replace(/\u00a0/g, " ");

    expect(masked).toContain("R$ ****");
    expect(masked).not.toContain("R$ 5.000,00");
  });
});

describe("ValuesVisibility (fiação)", () => {
  it("liga o clique do botão ao setter que alterna o estado", () => {
    const source = readSource();

    expect(source).toContain("onClick={onToggle}");
    expect(source).toContain("setHidden((value) => !value)");
    expect(source).toContain("hidden={hidden}");
    expect(source).toContain("onToggle={() => setHidden((value) => !value)}");
    expect(source).toContain('type="button"');
    expect(source).toContain("aria-pressed={!hidden}");
  });

  it("não usa efeito nem persistência (primeiro paint idêntico ao servidor)", () => {
    const source = readSource();

    for (const forbidden of [
      "useEffect",
      "localStorage",
      "sessionStorage",
      "document.cookie",
    ]) {
      expect(source).not.toContain(forbidden);
    }
  });
});

describe("ValuesVisibility (regressão de layout)", () => {
  it("preserva o contêiner flex com gap nos dois estados", () => {
    for (const hidden of ["true", "false"] as const) {
      const html = renderPanel(hidden === "true");
      const wrapper =
        html.match(new RegExp(`<div data-values-hidden="${hidden}"[^>]*>`))?.[0] ??
        "";

      // O wrapper substitui o antigo fragmento do MonthNavigation como filho do
      // flex da página; sem estas classes o seletor de mês e as zonas perdem os
      // 24px de espaçamento entre si.
      expect(wrapper).toContain("flex");
      expect(wrapper).toContain("flex-col");
      expect(wrapper).toContain("gap-6");
      expect(wrapper).toContain("w-full");
    }
  });
});
