export type ThemePreference = "system" | "light" | "dark";

/** Ids dos temas de acento disponíveis (cor de destaque). */
export type ThemeAccent = "cyber" | "indigo" | "violet" | "rose" | "teal";

/** Chave do localStorage em que a preferência de modo é persistida. */
export const THEME_STORAGE_KEY = "finfam-theme";

/** Chave do localStorage em que o tema de acento é persistido. */
export const ACCENT_STORAGE_KEY = "finfam-accent";

/** Rótulos pt-BR do seletor de aparência (ordem do ThemeToggle). */
export const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
}> = [
  { value: "system", label: "Sistema" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
];

/**
 * Temas de acento (cor de destaque): mudam apenas a cor primária (ações,
 * foco, links e seleção) — superfícies e cores de status são idênticos em
 * todos, preservando o verde→vermelho semântico do dashboard. `swatch` é a
 * cor primária clara, usada no seletor de /configuracoes. O tema `cyber`
 * (Neon 8-bit) é a exceção deliberada: skin escura completa com verde e
 * rosa-choque, fonte pixel, cantos quadrados e grade CRT.
 */
export const ACCENT_OPTIONS: ReadonlyArray<{
  value: ThemeAccent;
  label: string;
  swatch: string;
}> = [
  { value: "cyber", label: "Neon 8-bit", swatch: "#ff2a6d" },
  { value: "indigo", label: "Índigo", swatch: "#4f46e5" },
  { value: "violet", label: "Violeta", swatch: "#7c3aed" },
  { value: "rose", label: "Rosa", swatch: "#db2777" },
  { value: "teal", label: "Petróleo", swatch: "#0f766e" },
];

/** Valor bruto do storage → preferência válida ("system" é o default). */
export function sanitizeThemePreference(raw: string | null): ThemePreference {
  return raw === "light" || raw === "dark" ? raw : "system";
}

/** Valor bruto do storage → acento válido ("cyber" é o default). */
export function sanitizeThemeAccent(raw: string | null): ThemeAccent {
  return raw === "indigo" || raw === "violet" || raw === "rose" || raw === "teal"
    ? raw
    : "cyber";
}

/**
 * O `<html>` fica escuro? Preferência explícita vence; "system" segue o
 * sistema operacional (`prefers-color-scheme: dark`).
 */
export function resolveDarkEnabled(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): boolean {
  if (preference === "dark") return true;
  if (preference === "light") return false;
  return systemPrefersDark;
}

/** Classe que o `<html>` recebe para a preferência resolvida. */
export function themeHtmlClass(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): string {
  return resolveDarkEnabled(preference, systemPrefersDark) ? "dark" : "";
}

/** Valor do atributo `data-theme` para o acento escolhido. */
export function themeDataAttribute(accent: ThemeAccent): string {
  return accent;
}

/**
 * Script inline aplicado em `layout.tsx` antes do primeiro paint: lê o modo
 * persistido (ou o media query do sistema) e o acento persistido, e já
 * entra com a classe `dark` e o atributo `data-theme` corretos — sem flash
 * de tema errado.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var s=window.localStorage.getItem("${THEME_STORAGE_KEY}");var p=s==="light"||s==="dark"?s:"system";var d=p==="dark"||(p!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var c=document.documentElement.classList;if(d){c.add("dark")}else{c.remove("dark")}var a=window.localStorage.getItem("${ACCENT_STORAGE_KEY}");var v=a==="indigo"||a==="violet"||a==="rose"||a==="teal"?a:"cyber";document.documentElement.setAttribute("data-theme",v)}catch(e){}})();`;
