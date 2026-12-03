"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import {
  ACCENT_OPTIONS,
  ACCENT_STORAGE_KEY,
  sanitizeThemeAccent,
  type ThemeAccent,
} from "@/lib/theme";

/**
 * Seletor da cor de destaque (tema de acento): Índigo/Violeta/Rosa/Petróleo.
 * Persiste em localStorage e aplica o atributo `data-theme` no `<html>` na
 * hora; o `globals.css` troca só os tokens `primary*` — superfícies e cores
 * de status continuam idênticas em todos os temas. No SSR nenhuma opção vem
 * marcada (a preferência real só existe no cliente — sem mismatch); o
 * bootstrap de `layout.tsx` aplica o atributo antes do primeiro paint.
 */
export default function AccentToggle() {
  const [accent, setAccent] = useState<ThemeAccent | null>(null);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    } catch {
      raw = null;
    }
    setAccent(sanitizeThemeAccent(raw));
  }, []);

  function apply(next: ThemeAccent) {
    setAccent(next);
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, next);
    } catch {
      // Storage indisponível (modo privado): aplica só nesta sessão.
    }
    document.documentElement.setAttribute("data-theme", next);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    apply(sanitizeThemeAccent(event.target.value));
  }

  return (
    <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <legend className="sr-only">Cor de destaque</legend>
      {ACCENT_OPTIONS.map((option) => {
        const selected = accent === option.value;
        return (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-2 text-sm text-foreground-muted"
          >
            <input
              type="radio"
              name="accent"
              value={option.value}
              checked={selected}
              onChange={handleChange}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              style={{ backgroundColor: option.swatch }}
              className={`inline-block h-6 w-6 rounded-full transition ${
                selected
                  ? "ring-2 ring-primary ring-offset-2"
                  : "ring-1 ring-border-strong"
              }`}
            />
            <span
              className={
                selected ? "font-semibold text-foreground" : undefined
              }
            >
              {option.label}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
