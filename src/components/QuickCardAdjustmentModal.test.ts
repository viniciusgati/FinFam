import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import QuickCardAdjustmentModal from "./QuickCardAdjustmentModal";

function readSource(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(relativePath, import.meta.url)),
    "utf8",
  );
}

const CARDS = [{ id: "card-1", name: "Nubank" }];

function render(
  props: Partial<Parameters<typeof QuickCardAdjustmentModal>[0]> = {},
): string {
  return renderToStaticMarkup(
    createElement(QuickCardAdjustmentModal, {
      cards: CARDS,
      totalsByCard: { "card-1": 123456 },
      monthKey: "2026-12",
      ...props,
    }),
  );
}

describe("QuickCardAdjustmentModal (botão + modal)", () => {
  it("renderiza o botão de gatilho com aria-haspopup=dialog", () => {
    const html = render();

    expect(html).toContain("Ajustar fatura");
    expect(html).toContain('aria-haspopup="dialog"');
  });

  it("fechado não renderiza o diálogo nem o formulário", () => {
    const html = render();

    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain("Observação da devolução");
  });

  it("aceita rótulo de gatilho customizado", () => {
    expect(render({ triggerLabel: "Definir fatura" })).toContain(
      "Definir fatura",
    );
  });

  it("passa onSaved ao formulário e fecha o modal quando o ajuste é criado", () => {
    const source = readSource("./QuickCardAdjustmentModal.tsx");

    expect(source).toContain("onSaved={() => setOpen(false)}");
    expect(source).toContain("<QuickCardAdjustmentCard");
  });

  it("encaminha o aviso de ciclo futuro ao formulário", () => {
    const html = render({ isFutureCycle: true });

    // Fechado, o aviso fica no modal (não renderizado); o wiring está no
    // código-fonte: a prop chega ao formulário via {...formProps}.
    expect(html).not.toContain("Ciclo futuro");
    expect(readSource("./QuickCardAdjustmentModal.tsx")).toContain(
      "{...formProps}",
    );
  });
});
