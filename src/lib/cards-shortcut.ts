/**
 * Atalhos de teclado da tela `/cartoes` (navegação por setas).
 *
 * Funções puras: decidem a ação a partir do evento de teclado, sem tocar em
 * estado ou DOM — o componente só mapeia a ação para `selectCard`/
 * `navigateMonth`. Cobertas por cards-shortcut.test.ts.
 *
 * - `←`/`→`: cartão anterior/próximo (eixo principal da tela).
 * - `Shift`+`←`/`→`: mês anterior/próximo.
 * - Modificadores (Ctrl/Cmd/Alt) e campos de texto nunca capturam a seta:
 *   não sequestra atalhos do navegador nem move o cursor de digitação.
 */

export type CardsShortcutAction =
  | "card-prev"
  | "card-next"
  | "month-prev"
  | "month-next";

export interface CardsShortcutInput {
  key: string;
  shiftKey: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  /** Alvo do evento é campo editável/`select`? Ver `isTextInputTarget`. */
  isTextInput?: boolean;
}

/**
 * Alvo editável (input, textarea, select ou contenteditable): as setas
 * pertencem ao cursor/à navegação nativa do campo. Lê só o que interessa do
 * alvo (`tagName`/`isContentEditable`), então aceita qualquer `EventTarget`.
 */
export function isTextInputTarget(target: unknown): boolean {
  if (typeof target !== "object" || target === null) return false;
  const element = target as {
    tagName?: unknown;
    isContentEditable?: unknown;
  };
  if (element.isContentEditable === true) return true;
  return (
    element.tagName === "INPUT" ||
    element.tagName === "TEXTAREA" ||
    element.tagName === "SELECT"
  );
}

/** Ação correspondente à tecla pressionada, ou `null` quando não é atalho. */
export function resolveCardsShortcut(
  input: CardsShortcutInput,
): CardsShortcutAction | null {
  if (input.isTextInput) return null;
  if (input.altKey || input.ctrlKey || input.metaKey) return null;

  switch (input.key) {
    case "ArrowLeft":
      return input.shiftKey ? "month-prev" : "card-prev";
    case "ArrowRight":
      return input.shiftKey ? "month-next" : "card-next";
    default:
      return null;
  }
}
