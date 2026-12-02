import { describe, expect, it } from "vitest";
import {
  isTextInputTarget,
  resolveCardsShortcut,
} from "./cards-shortcut";

describe("resolveCardsShortcut", () => {
  it("←/→ navega entre cartões", () => {
    expect(resolveCardsShortcut({ key: "ArrowLeft", shiftKey: false })).toBe(
      "card-prev",
    );
    expect(resolveCardsShortcut({ key: "ArrowRight", shiftKey: false })).toBe(
      "card-next",
    );
  });

  it("Shift+←/→ muda o mês", () => {
    expect(resolveCardsShortcut({ key: "ArrowLeft", shiftKey: true })).toBe(
      "month-prev",
    );
    expect(resolveCardsShortcut({ key: "ArrowRight", shiftKey: true })).toBe(
      "month-next",
    );
  });

  it("teclas que não são setas horizontais não viram atalho", () => {
    for (const key of [
      "ArrowUp",
      "ArrowDown",
      "a",
      "Enter",
      "Escape",
      "Tab",
      "",
    ]) {
      expect(resolveCardsShortcut({ key, shiftKey: false })).toBeNull();
    }
  });

  it("modificadores (Ctrl/Cmd/Alt) não capturam a seta", () => {
    expect(
      resolveCardsShortcut({ key: "ArrowLeft", shiftKey: false, ctrlKey: true }),
    ).toBeNull();
    expect(
      resolveCardsShortcut({ key: "ArrowRight", shiftKey: false, metaKey: true }),
    ).toBeNull();
    expect(
      resolveCardsShortcut({ key: "ArrowRight", shiftKey: false, altKey: true }),
    ).toBeNull();
  });

  it("campo de texto nunca perde o cursor para os atalhos", () => {
    expect(
      resolveCardsShortcut({
        key: "ArrowRight",
        shiftKey: false,
        isTextInput: true,
      }),
    ).toBeNull();
    expect(
      resolveCardsShortcut({
        key: "ArrowLeft",
        shiftKey: true,
        isTextInput: true,
      }),
    ).toBeNull();
  });
});

describe("isTextInputTarget", () => {
  it("reconhece input, textarea, select e contenteditable", () => {
    expect(isTextInputTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTextInputTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTextInputTarget({ tagName: "SELECT" })).toBe(true);
    expect(
      isTextInputTarget({ tagName: "DIV", isContentEditable: true }),
    ).toBe(true);
  });

  it("botões, o body e alvos sem tag não são campos de texto", () => {
    expect(isTextInputTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isTextInputTarget({ tagName: "BODY" })).toBe(false);
    expect(isTextInputTarget({})).toBe(false);
    expect(isTextInputTarget(null)).toBe(false);
    expect(isTextInputTarget(undefined)).toBe(false);
    expect(isTextInputTarget("input")).toBe(false);
  });
});
