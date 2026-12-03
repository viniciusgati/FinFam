export type ThemePreference = "system" | "light" | "dark";

/** Chave do localStorage em que a preferência de tema é persistida. */
export const THEME_STORAGE_KEY = "finfam-theme";

/** Rótulos pt-BR do seletor de aparência (ordem do ThemeToggle). */
export const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
}> = [
  { value: "system", label: "Sistema" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
];

/** Valor bruto do storage → preferência válida ("system" é o default). */
export function sanitizeThemePreference(raw: string | null): ThemePreference {
  return raw === "light" || raw === "dark" ? raw : "system";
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

/**
 * Script inline aplicado em `layout.tsx` antes do primeiro paint: lê a
 * preferência persistida (ou o media query do sistema) e já entra com a
 * classe `dark` correta — sem flash de tema errado.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var s=window.localStorage.getItem("${THEME_STORAGE_KEY}");var p=s==="light"||s==="dark"?s:"system";var d=p==="dark"||(p!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var c=document.documentElement.classList;if(d){c.add("dark")}else{c.remove("dark")}}catch(e){}})();`;
