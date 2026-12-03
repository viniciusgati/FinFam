import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  THEME_BOOTSTRAP_SCRIPT,
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  resolveDarkEnabled,
  sanitizeThemePreference,
  themeHtmlClass,
} from "./theme";

/**
 * Guarda o sistema de tema do FinFam: base clara com tokens do Tailwind v4,
 * tema escuro via classe `dark` no `<html>`, aplicada antes do primeiro
 * paint pelo script de bootstrap em `layout.tsx`.
 */

function readAppFile(relativePath: string): string {
  return readFileSync(
    fileURLToPath(new URL(relativePath, import.meta.url)),
    "utf8",
  );
}

describe("preferência de tema (puro)", () => {
  it("sanitizeThemePreference aceita só light/dark; o resto vira system", () => {
    expect(sanitizeThemePreference(null)).toBe("system");
    expect(sanitizeThemePreference("")).toBe("system");
    expect(sanitizeThemePreference("escuro")).toBe("system");
    expect(sanitizeThemePreference("system")).toBe("system");
    expect(sanitizeThemePreference("light")).toBe("light");
    expect(sanitizeThemePreference("dark")).toBe("dark");
  });

  it("resolveDarkEnabled: preferência explícita vence o sistema", () => {
    expect(resolveDarkEnabled("dark", false)).toBe(true);
    expect(resolveDarkEnabled("light", true)).toBe(false);
    expect(resolveDarkEnabled("system", true)).toBe(true);
    expect(resolveDarkEnabled("system", false)).toBe(false);
  });

  it("themeHtmlClass devolve dark ou string vazia", () => {
    expect(themeHtmlClass("dark", false)).toBe("dark");
    expect(themeHtmlClass("light", true)).toBe("");
    expect(themeHtmlClass("system", true)).toBe("dark");
    expect(themeHtmlClass("system", false)).toBe("");
  });

  it("opções do seletor em pt-BR, com Sistema primeiro", () => {
    expect(THEME_OPTIONS.map((option) => option.label)).toEqual([
      "Sistema",
      "Claro",
      "Escuro",
    ]);
    expect(THEME_OPTIONS.map((option) => option.value)).toEqual([
      "system",
      "light",
      "dark",
    ]);
  });
});

describe("script de bootstrap", () => {
  it("lê a chave do storage, respeita preferência e cai no media query", () => {
    expect(THEME_BOOTSTRAP_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_BOOTSTRAP_SCRIPT).toContain("localStorage.getItem");
    expect(THEME_BOOTSTRAP_SCRIPT).toContain(
      'matchMedia("(prefers-color-scheme: dark)")',
    );
    expect(THEME_BOOTSTRAP_SCRIPT).toContain('c.add("dark")');
    expect(THEME_BOOTSTRAP_SCRIPT).toContain('c.remove("dark")');
  });

  it("preferência light explícita não abre media query de escuro antes", () => {
    // `p !== "light"` garante que light nunca resolve escuro.
    expect(THEME_BOOTSTRAP_SCRIPT).toContain('p!=="light"');
  });
});

describe("guardas do tema nos fontes", () => {
  it("globals.css declara a variante dark por classe e os dois conjuntos de tokens", () => {
    const css = readAppFile("../app/globals.css");

    expect(css).toContain("@custom-variant dark");
    expect(css).toMatch(/color-scheme:\s*light/);
    expect(css).toMatch(/\.dark\s*\{/);

    for (const token of [
      "--color-canvas",
      "--color-surface",
      "--color-surface-raised",
      "--color-border",
      "--color-foreground",
      "--color-status-ok",
      "--color-status-warn",
      "--color-status-danger",
      "--color-status-info",
    ]) {
      // Declaração no @theme (claro) + sobrescrita no .dark (escuro);
      // usos como `var(--color-*)` não contam (não terminam em ":").
      expect(
        css.match(new RegExp(`${token.replace(/-/g, "\\-")}:`, "g")),
      ).toHaveLength(2);
    }
  });

  it("layout.tsx aplica o script antes do paint e não fixa o tema escuro", () => {
    const layout = readAppFile("../app/layout.tsx");

    expect(layout).toContain("THEME_BOOTSTRAP_SCRIPT");
    expect(layout).toContain("suppressHydrationWarning");
    expect(layout).not.toMatch(/className=\{`dark/);
    expect(layout).toContain('variable: "--font-sans"');
  });

  it("layout.tsx declara themeColor para os dois temas", () => {
    const layout = readAppFile("../app/layout.tsx");

    expect(layout).toContain('"#f5f7fb"');
    expect(layout).toContain('"#0b1120"');
    expect(layout).toContain('colorScheme: "light dark"');
  });
});
