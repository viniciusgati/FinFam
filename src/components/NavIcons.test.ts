import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MOBILE_TABS, NAV_ITEMS } from "@/lib/navigation";
import { CollapseIcon, NAV_ICONS, NAV_ICONS_FILLED } from "./NavIcons";

describe("NAV_ICONS", () => {
  it("cobre exatamente os ícones usados pela navegação", () => {
    const used = new Set(NAV_ITEMS.map((item) => item.icon));
    expect(Object.keys(NAV_ICONS).sort()).toEqual([...used].sort());
  });

  it("cada ícone renderiza SVG 24×24 com traço em currentColor", () => {
    for (const item of NAV_ITEMS) {
      const html = renderToStaticMarkup(NAV_ICONS[item.icon]);
      expect(html).toContain('viewBox="0 0 24 24"');
      expect(html).toContain('stroke="currentColor"');
      expect(html).toMatch(/<(path|rect|circle)/);
    }
  });

  it("inclui o ícone de ajuda (círculo com interrogação) entre os 9 itens", () => {
    expect(NAV_ITEMS).toHaveLength(9);
    const html = renderToStaticMarkup(NAV_ICONS.ajuda);
    expect(html).toContain('viewBox="0 0 24 24"');
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain("<circle");
  });

  it("ícone do controle de recolher/expandir segue o mesmo padrão dos ícones do menu", () => {
    const html = renderToStaticMarkup(createElement(CollapseIcon));

    expect(html).toContain('viewBox="0 0 24 24"');
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain("<path");
  });
});

describe("NAV_ICONS_FILLED (estado ativo da barra inferior)", () => {
  it("cobre exatamente os 4 atalhos da barra inferior", () => {
    const used = new Set(MOBILE_TABS.map((tab) => tab.icon));
    expect(Object.keys(NAV_ICONS_FILLED).sort()).toEqual([...used].sort());
  });

  it("cada versão sólida preenche em currentColor e é decorativa", () => {
    for (const tab of MOBILE_TABS) {
      const html = renderToStaticMarkup(NAV_ICONS_FILLED[tab.icon]);
      expect(html).toContain('fill="currentColor"');
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain('focusable="false"');
      expect(html).toMatch(/<(path|rect|circle)/);
    }
  });

  it("os sólidos puros não usam traço (entradas usa seta traçada sobre a base)", () => {
    for (const icon of ["dashboard", "gastos", "cartoes"] as const) {
      expect(renderToStaticMarkup(NAV_ICONS_FILLED[icon])).not.toContain(
        'stroke="currentColor"',
      );
    }
  });

  it("usa fill-rule evenodd nos recortes dos detalhes (porta, faixa, linhas)", () => {
    for (const icon of ["dashboard", "gastos", "cartoes"] as const) {
      const html = renderToStaticMarkup(NAV_ICONS_FILLED[icon]);
      expect(html).toContain('fill-rule="evenodd"');
    }
  });
});
