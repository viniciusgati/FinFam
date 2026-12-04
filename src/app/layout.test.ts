import { describe, expect, it, vi } from "vitest";
import { metadata } from "./layout";

// `next/font/google` só é transpilado pelo build do Next; no Vitest o mock
// devolve a API mínima usada no `layout.tsx`.
vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "--font-sans" }),
  Press_Start_2P: () => ({ variable: "--font-pixel" }),
}));

describe("metadata do layout raiz", () => {
  it("declara favicon para o browser não registrar 404 em /favicon.ico (regressão #373)", () => {
    const icons = metadata.icons as { icon?: string } | undefined;
    expect(icons?.icon).toBe("/icons/icon.svg");
  });
});
