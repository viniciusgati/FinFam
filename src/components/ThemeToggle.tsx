"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import {
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  sanitizeThemePreference,
  themeHtmlClass,
  type ThemePreference,
} from "@/lib/theme";

const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Seletor de aparência (Sistema/Claro/Escuro). Persiste em localStorage e
 * aplica/remover a classe `dark` no `<html>` na hora; com "Sistema",
 * acompanha a mudança de tema do sistema operacional. No SSR nenhuma opção
 * vem marcada (a preferência real só existe no cliente — sem mismatch).
 */
export default function ThemeToggle() {
  const [preference, setPreference] = useState<ThemePreference | null>(null);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      raw = null;
    }
    setPreference(sanitizeThemePreference(raw));
  }, []);

  // "Sistema": reage à troca de tema do SO enquanto a preferência é system.
  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia(SYSTEM_DARK_QUERY);
    const onChange = () => {
      document.documentElement.classList.toggle("dark", media.matches);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference]);

  function apply(next: ThemePreference) {
    setPreference(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage indisponível (modo privado): aplica só nesta sessão.
    }
    const systemDark = window.matchMedia(SYSTEM_DARK_QUERY).matches;
    document.documentElement.classList.toggle(
      "dark",
      themeHtmlClass(next, systemDark) === "dark",
    );
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    apply(sanitizeThemePreference(event.target.value));
  }

  return (
    <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <legend className="sr-only">Tema do app</legend>
      {THEME_OPTIONS.map((option) => (
        <label
          key={option.value}
          className="flex items-center gap-2 text-sm text-foreground-muted"
        >
          <input
            type="radio"
            name="tema"
            value={option.value}
            checked={preference === option.value}
            onChange={handleChange}
            className="h-4 w-4 accent-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
