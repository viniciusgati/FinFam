import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import MonthNavStatus, { type MonthNavStatusProps } from "./MonthNavStatus";

function render(overrides: Partial<MonthNavStatusProps> = {}): string {
  const props: MonthNavStatusProps = {
    phase: "idle",
    onRetry: () => {},
    ...overrides,
  };
  return renderToStaticMarkup(createElement(MonthNavStatus, props));
}

describe("MonthNavStatus (markup estático)", () => {
  it("não renderiza nada em idle", () => {
    expect(render({ phase: "idle" })).toBe("");
  });

  it("mostra o status acessível durante a troca de mês", () => {
    const html = render({ phase: "pending" });

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Atualizando o mês…");
    expect(html).not.toContain("Tentar novamente");
  });

  it("mostra o alerta e o botão de tentar novamente no stalled", () => {
    const onRetry = vi.fn();
    const html = render({ phase: "stalled", onRetry });

    expect(html).toContain('role="alert"');
    expect(html).toContain("A atualização do mês está demorando.");
    expect(html).toContain("Tentar novamente");
    expect(html).toContain('type="button"');
    expect(html).not.toContain("Atualizando o mês…");
  });
});
