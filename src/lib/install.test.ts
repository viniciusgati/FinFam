import { describe, expect, it } from "vitest";
import { INSTALL_APP_LABEL, installAppState } from "./install";

describe("installAppState", () => {
  it("esconde o botão quando o app já roda instalado (standalone)", () => {
    expect(installAppState({ promptAvailable: true, standalone: true })).toBe(
      "installed",
    );
    expect(installAppState({ promptAvailable: false, standalone: true })).toBe(
      "installed",
    );
  });

  it("mostra o botão quando o navegador sinaliza instalabilidade", () => {
    expect(installAppState({ promptAvailable: true, standalone: false })).toBe(
      "installable",
    );
  });

  it("esconde o botão sem sinal de instalabilidade (ex.: iOS Safari)", () => {
    expect(installAppState({ promptAvailable: false, standalone: false })).toBe(
      "hidden",
    );
  });

  it("rotula o botão em pt-BR", () => {
    expect(INSTALL_APP_LABEL).toBe("Instalar app");
  });
});
