import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import QuickExpenseModal from "./QuickExpenseModal";

function readSource(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(relativePath, import.meta.url)),
    "utf8",
  );
}

const CARDS = [{ id: "1", name: "Nubank" }];

function render(props: Partial<Parameters<typeof QuickExpenseModal>[0]> = {}) {
  return renderToStaticMarkup(
    createElement(QuickExpenseModal, {
      cards: CARDS,
      referenceMonthKey: "2026-12",
      ...props,
    }),
  );
}

describe("QuickExpenseModal (botão + modal)", () => {
  it("renderiza o botão de gatilho grande com aria-haspopup=dialog", () => {
    const html = render();

    expect(html).toContain("Lançar");
    expect(html).toContain('aria-haspopup="dialog"');
  });

  it("fechado não renderiza o diálogo nem o formulário", () => {
    const html = render();

    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain("Forma de pagamento");
  });

  it("aceita rótulo de gatilho customizado", () => {
    expect(render({ triggerLabel: "Lançar no cartão" })).toContain(
      "Lançar no cartão",
    );
  });

  it("passa onSaved ao formulário e fecha o modal ao salvar", () => {
    const source = readSource("./QuickExpenseModal.tsx");

    expect(source).toContain("onSaved={() => setOpen(false)}");
    expect(source).toContain("<QuickExpenseCard");
  });

  it("encaminha cardOnly ao formulário (modo do próximo ciclo)", () => {
    const source = readSource("./QuickExpenseModal.tsx");

    expect(source).toContain("{...formProps}");
  });
});
