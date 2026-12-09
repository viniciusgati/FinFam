import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MoneyText from "./MoneyText";
import ValuesVisibility, {
  ValuesVisibilityContext,
  ValuesVisibilityShell,
} from "./ValuesVisibility";

function render(children: ReactNode = createElement("p", null, "conteúdo")) {
  return renderToStaticMarkup(
    createElement(ValuesVisibility, null, children),
  );
}

// `children` é passado como argumento adicional (regra react/no-children-prop).
const ShellForTest = ValuesVisibilityShell as unknown as (
  props: { hidden: boolean; onToggle: () => void },
  children?: ReactNode,
) => ReactNode;

function renderShell(
  hidden: boolean,
  children: ReactNode = createElement("p", null, "conteúdo"),
) {
  return renderToStaticMarkup(
    createElement(ShellForTest, { hidden, onToggle: () => {} }, children),
  );
}

/** Shell dentro do provider, como o default export monta os consumidores. */
function renderWithContext(hidden: boolean, children: ReactNode) {
  return renderToStaticMarkup(
    createElement(
      ValuesVisibilityContext.Provider,
      { value: { hidden } },
      createElement(ShellForTest, { hidden, onToggle: () => {} }, children),
    ),
  );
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

describe("ValuesVisibilityShell (estado revelado)", () => {
  const html = renderShell(false);

  it("marca o wrapper como revelado e alterna os rótulos e aria-pressed", () => {
    expect(html).toContain('data-values-hidden="false"');
    expect(html).not.toContain('data-values-hidden="true"');
    expect(html).toContain('aria-label="Ocultar valores"');
    expect(html).toContain('title="Ocultar valores"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toContain("Mostrar valores");
  });

  it("troca o ícone para olho cortado", () => {
    expect(html).toContain('data-icon="eye-off"');
    expect(html).not.toContain('data-icon="eye"');
    expect(html).toContain('d="m2 2 20 20"');
    expect(html).not.toContain(
      'd="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"',
    );
  });

  it("continua renderizando os filhos", () => {
    expect(html).toContain("conteúdo");
  });

  it("mostra o valor real dos filhos via contexto no estado revelado", () => {
    const revealed = renderWithContext(
      false,
      createElement(MoneyText, { text: "R$ 5.000,00" }),
    ).replace(/\u00a0/g, " ");

    expect(revealed).toContain("R$ 5.000,00");
    expect(revealed).not.toContain("R$ ****");
    expect(revealed).toContain('data-values-hidden="false"');
  });

  it("continua mascarando os filhos via contexto no estado oculto", () => {
    const masked = renderWithContext(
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
    expect(source).toContain("setHidden(toggleHidden)");
    expect(source).toContain("hidden={hidden}");
    expect(source).toContain("onToggle={() => setHidden(toggleHidden)}");
    expect(source).toContain('type="button"');
    expect(source).toContain("aria-pressed={view.pressed}");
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
      const html = renderShell(hidden === "true");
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
