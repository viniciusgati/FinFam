import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

function readSource(): string {
  return readFileSync(
    fileURLToPath(new URL("./AppModal.tsx", import.meta.url)),
    "utf8",
  );
}

describe("AppModal (arquitetura do portal)", () => {
  it("abre via portal no body (regressão: modal preso em ancestral com transform)", () => {
    // O overlay fixed era filho da zona Ações; o transform residual da
    // animação de entrada criava um containing block e o modal ficava
    // espremido atrás dos cards. O portal no body elimina a classe inteira
    // de bugs de empilhamento.
    const source = readSource();

    expect(source).toContain('createPortal(overlay, document.body)');
    expect(source).toContain('from "react-dom"');
    // O guard de fechado vem antes do portal (sem document no SSR).
    expect(source.indexOf("if (!open) return null;")).toBeLessThan(
      source.indexOf("createPortal("),
    );
  });

  it("mantém o diálogo acessível com rótulo, trap de foco e devolução de foco", () => {
    const source = readSource();

    expect(source).toContain('role="dialog"');
    expect(source).toContain('aria-modal="true"');
    expect(source).toContain('aria-label={label}');
    expect(source).toContain("previousActive?.focus()");
    expect(source).toContain('event.key === "Escape"');
  });
});
