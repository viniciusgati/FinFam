import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ValuesVisibility, {
  ValuesVisibilityShell,
} from "./ValuesVisibility";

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

describe("ValuesVisibilityShell (estado revelado)", () => {
  type ShellProps = { hidden: boolean; onToggle: () => void };
  // `children` é passado como argumento adicional (regra react/no-children-prop).
  const ShellForTest = ValuesVisibilityShell as unknown as (
    props: ShellProps,
    children?: React.ReactNode,
  ) => React.ReactNode;

  function renderRevealed(
    children: React.ReactNode = createElement("p", null, "conteúdo"),
  ) {
    return renderToStaticMarkup(
      createElement(
        ShellForTest,
        { hidden: false, onToggle: () => {} },
        children,
      ) as React.ReactElement,
    );
  }

  it("revela os valores: data-values-hidden=false", () => {
    const html = renderRevealed();

    expect(html).toContain('data-values-hidden="false"');
    expect(html).not.toContain('data-values-hidden="true"');
  });

  it("oferece a ação de ocultar os valores, marcada como pressionada", () => {
    const html = renderRevealed();

    expect(html).toContain('aria-label="Ocultar valores"');
    expect(html).toContain('title="Ocultar valores"');
    expect(html).toContain('aria-pressed="true"');
  });

  it("troca para o ícone de olho cortado", () => {
    const html = renderRevealed();

    expect(html).toContain('d="m2 2 20 20"');
    expect(html).not.toContain(
      'd="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"',
    );
  });

  it("continua renderizando os filhos", () => {
    const html = renderRevealed();

    expect(html).toContain("conteúdo");
  });
});
