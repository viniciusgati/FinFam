import { describe, expect, it } from "vitest";
import {
  toggleHidden,
  valuesVisibilityView,
  type ValuesVisibilityView,
} from "./values-visibility";

describe("toggleHidden", () => {
  it("oculta quando revelado e revela quando oculto", () => {
    expect(toggleHidden(true)).toBe(false);
    expect(toggleHidden(false)).toBe(true);
  });

  it("volta ao estado original ao alternar duas vezes (ida e volta)", () => {
    for (const hidden of [true, false]) {
      expect(toggleHidden(toggleHidden(hidden))).toBe(hidden);
    }
  });
});

describe("valuesVisibilityView", () => {
  it("oculto: pede para mostrar, desmarcado e com ícone de olho aberto", () => {
    const view: ValuesVisibilityView = valuesVisibilityView(true);

    expect(view).toEqual({
      hidden: true,
      label: "Mostrar valores",
      pressed: false,
      dataValuesHidden: "true",
      icon: "eye",
    });
  });

  it("revelado: pede para ocultar, marcado e com ícone de olho cortado", () => {
    const view: ValuesVisibilityView = valuesVisibilityView(false);

    expect(view).toEqual({
      hidden: false,
      label: "Ocultar valores",
      pressed: true,
      dataValuesHidden: "false",
      icon: "eye-off",
    });
  });
});
