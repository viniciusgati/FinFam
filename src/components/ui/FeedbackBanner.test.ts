import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FeedbackBanner from "./FeedbackBanner";

function render(props: {
  tone: "ok" | "error" | "info";
  children: string;
  className?: string;
}): string {
  return renderToStaticMarkup(createElement(FeedbackBanner, props));
}

describe("FeedbackBanner (markup estático)", () => {
  it("erro usa role=alert com aria-live=assertive (lido imediatamente)", () => {
    const html = render({
      tone: "error",
      children: "Não foi possível salvar. Tente novamente.",
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-live="assertive"');
    expect(html).toContain("text-status-danger");
    expect(html).toContain("Não foi possível salvar. Tente novamente.");
  });

  it("ok e info usam role=status com aria-live=polite", () => {
    for (const tone of ["ok", "info"] as const) {
      const html = render({ tone, children: "Salvo." });

      expect(html).toContain('role="status"');
      expect(html).toContain('aria-live="polite"');
    }
  });

  it("cada tom colore texto e ponto indicador com o token de status", () => {
    expect(render({ tone: "ok", children: "Ok" })).toContain("bg-status-ok");
    expect(render({ tone: "info", children: "Info" })).toContain(
      "bg-status-info",
    );
  });

  it("o ponto é decorativo (aria-hidden) e o texto é legível", () => {
    const html = render({ tone: "ok", children: "Lançamento salvo." });

    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(">Lançamento salvo.<");
  });

  it("acrescenta a className recebida", () => {
    const html = render({
      tone: "error",
      children: "Erro.",
      className: "min-h-5",
    });

    expect(html).toContain("min-h-5");
  });
});
