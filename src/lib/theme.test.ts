import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ACCENT_OPTIONS,
  ACCENT_STORAGE_KEY,
  THEME_BOOTSTRAP_SCRIPT,
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  resolveDarkEnabled,
  sanitizeThemeAccent,
  sanitizeThemePreference,
  themeHtmlClass,
} from "./theme";

/**
 * Guarda o sistema de tema do FinFam: base clara com tokens do Tailwind v4,
 * tema escuro via classe `dark` no `<html>`, cor de destaque via atributo
 * `data-theme` — ambos aplicados antes do primeiro paint pelo script de
 * bootstrap em `layout.tsx`.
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

  it("acentos: cinco temas com rótulo pt-BR, Neon 8-bit primeiro", () => {
    expect(ACCENT_OPTIONS.map((option) => option.value)).toEqual([
      "cyber",
      "indigo",
      "violet",
      "rose",
      "teal",
    ]);
    expect(ACCENT_OPTIONS.map((option) => option.label)).toEqual([
      "Neon 8-bit",
      "Índigo",
      "Violeta",
      "Rosa",
      "Petróleo",
    ]);
    for (const option of ACCENT_OPTIONS) {
      expect(option.swatch).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("sanitizeThemeAccent aceita só os ids válidos; o resto vira cyber (padrão)", () => {
    expect(sanitizeThemeAccent(null)).toBe("cyber");
    expect(sanitizeThemeAccent("")).toBe("cyber");
    expect(sanitizeThemeAccent("azul")).toBe("cyber");
    expect(sanitizeThemeAccent("indigo")).toBe("indigo");
    expect(sanitizeThemeAccent("violet")).toBe("violet");
    expect(sanitizeThemeAccent("rose")).toBe("rose");
    expect(sanitizeThemeAccent("teal")).toBe("teal");
    expect(sanitizeThemeAccent("cyber")).toBe("cyber");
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

  it("aplica o acento persistido via data-theme antes do paint", () => {
    expect(THEME_BOOTSTRAP_SCRIPT).toContain(ACCENT_STORAGE_KEY);
    expect(THEME_BOOTSTRAP_SCRIPT).toContain(
      'document.documentElement.setAttribute("data-theme",v)',
    );
    // Ids inválidos caem no padrão neon 8-bit.
    expect(THEME_BOOTSTRAP_SCRIPT).toContain(
      'a==="indigo"||a==="violet"||a==="rose"||a==="teal"?a:"cyber"',
    );
  });
});

describe("guardas do tema nos fontes", () => {
  it("globals.css declara a variante dark por classe e os conjuntos de tokens", () => {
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
      // @theme (claro) + .dark (escuro) + [data-theme="cyber"] (neon 8-bit);
      // usos como `var(--color-*)` não contam (não terminam em ":").
      expect(
        css.match(new RegExp(`${token.replace(/-/g, "\\-")}:`, "g")),
      ).toHaveLength(3);
    }
  });

  it("globals.css declara os quatro temas de acento via data-theme (claro e escuro)", () => {
    const css = readAppFile("../app/globals.css");

    for (const accent of ["violet", "rose", "teal"]) {
      expect(css).toContain(`[data-theme="${accent}"]`);
      expect(css).toContain(`.dark[data-theme="${accent}"]`);
    }
    // Status semânticos ficam fora dos blocos de acento: trocar a cor de
    // destaque nunca muda o verde→vermelho do dashboard.
    const violetBlock = css.slice(
      css.indexOf('[data-theme="violet"]'),
      css.indexOf('[data-theme="rose"]'),
    );
    expect(violetBlock).not.toContain("--color-status-");
  });

  it("globals.css declara a skin Neon 8-bit completa (cyber)", () => {
    const css = readAppFile("../app/globals.css");

    // Rosa-choque primário, verde neon no ok, cantos zero.
    expect(css).toContain('[data-theme="cyber"]');
    expect(css).toContain("--color-primary: #ff2a6d");
    expect(css).toContain("--color-status-ok: #39ff14");
    expect(css).toContain("--color-primary-contrast: #1a0011");
    for (const token of ["--radius-lg", "--radius-xl", "--radius-2xl"]) {
      expect(css).toContain(`${token}: 0;`);
    }
    // Grade CRT + scanlines + glow neon + fonte pixel nos títulos.
    expect(css).toContain("repeating-linear-gradient");
    expect(css).toContain("44px 44px");
    expect(css).toContain(".dark[data-theme=\"cyber\"] section.shadow-sm");
    expect(css).toContain("var(--font-pixel, monospace)");
  });

  it("globals.css guarda motion, shimmer e glow do escuro com reduced-motion", () => {
    const css = readAppFile("../app/globals.css");

    // Entrada escalonada dos cards das zonas + shimmer dos skeletons.
    expect(css).toContain("@keyframes finfam-enter");
    expect(css).toContain("[data-zone] > *");
    expect(css).toContain("@keyframes finfam-shimmer");
    expect(css).toContain(".shimmer");
    // Transição suave na troca de tema.
    expect(css).toMatch(/body\s*\{\s*transition:/);
    // Profundidade na cor do acento nos cards do tema escuro.
    expect(css).toContain(".dark section.shadow-sm");
    expect(css).toContain("color-mix(in srgb, var(--color-primary) 45%");
    // Tudo desligado quando o sistema pede menos movimento.
    expect(css).toContain("prefers-reduced-motion");
  });

  it("globals.css centraliza a escala de raio (cantos) em tokens do tema", () => {
    const css = readAppFile("../app/globals.css");

    // Os utilitários rounded-lg/xl/2xl leem estes tokens: ajustar o "quão
    // redondo" o app é significa tocar um único lugar.
    expect(css).toContain("--radius-lg: 0.625rem");
    expect(css).toContain("--radius-xl: 0.875rem");
    expect(css).toContain("--radius-2xl: 1.25rem");
  });

  it("a entrada dos cards anima só opacidade, nunca transform (regressão do modal)", () => {
    // Qualquer transform (mesmo identidade residual de fill-mode) vira
    // containing block de elementos fixed e aprisionava o modal do dashboard
    // dentro da zona Ações. A entrada só pode mexer em opacidade.
    const css = readAppFile("../app/globals.css");

    const start = css.indexOf("@keyframes finfam-enter");
    expect(start).toBeGreaterThanOrEqual(0);
    const braceStart = css.indexOf("{", start);
    let depth = 0;
    let end = -1;
    for (let index = braceStart; index < css.length; index += 1) {
      if (css[index] === "{") depth += 1;
      else if (css[index] === "}") {
        depth -= 1;
        if (depth === 0) {
          end = index;
          break;
        }
      }
    }
    const keyframes = css.slice(start, end + 1);
    expect(keyframes).toContain("opacity: 0");
    expect(keyframes).toContain("opacity: 1");
    expect(keyframes).not.toContain("transform");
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

    expect(layout).toContain('"#f6f4f0"');
    expect(layout).toContain('"#141210"');
    expect(layout).toContain('colorScheme: "light dark"');
  });
});
