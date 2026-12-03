import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Badge from "./Badge";

function render(props: {
  tone?: "neutral" | "ok" | "warn" | "danger" | "info";
  children: string;
  className?: string;
}): string {
  return renderToStaticMarkup(createElement(Badge, props));
}

describe("Badge (markup estático)", () => {
  it("tom neutro (padrão) usa a superfície forte", () => {
    const html = render({ children: "Rascunho" });

    expect(html).toContain("bg-surface-strong/60");
    expect(html).toContain("text-foreground-muted");
    expect(html).toContain(">Rascunho<");
  });

  it("tons de status usam os tokens semânticos do tema", () => {
    expect(render({ tone: "ok", children: "Ok" })).toContain("text-status-ok");
    expect(render({ tone: "warn", children: "Atenção" })).toContain(
      "text-status-warn",
    );
    expect(render({ tone: "danger", children: "Crítico" })).toContain(
      "text-status-danger",
    );
    expect(render({ tone: "info", children: "Novo" })).toContain(
      "text-status-info",
    );
  });

  it("todo selo é redondo e pequeno, com fundo translúcido do tom", () => {
    const html = render({ tone: "ok", children: "Ok" });

    expect(html).toContain("rounded-full");
    expect(html).toContain("bg-status-ok/15");
    expect(html).toContain("text-xs");
  });

  it("acrescenta a className recebida", () => {
    const html = render({ tone: "ok", children: "Ok", className: "ml-2" });

    expect(html).toContain("ml-2");
  });
});
