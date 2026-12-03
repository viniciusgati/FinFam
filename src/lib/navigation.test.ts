import { describe, expect, it } from "vitest";
import { NAV_ICONS } from "@/components/NavIcons";
import { isActivePath, MOBILE_TABS, NAV_ITEMS } from "./navigation";

describe("NAV_ITEMS", () => {
  it("lista exatamente as 9 rotas na ordem esperada", () => {
    expect(NAV_ITEMS.map((item) => item.href)).toEqual([
      "/",
      "/entradas",
      "/saidas",
      "/gastos",
      "/compras",
      "/cartoes",
      "/historico",
      "/configuracoes",
      "/ajuda",
    ]);
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      "Dashboard",
      "Entradas",
      "Saídas fixas",
      "Gastos avulsos",
      "Lista de compras",
      "Cartões",
      "Histórico",
      "Configurações",
      "Ajuda",
    ]);
  });

  it("define um ícone para cada rota, sem repetições", () => {
    const icons = NAV_ITEMS.map((item) => item.icon);
    expect(icons).toEqual([
      "dashboard",
      "entradas",
      "saidas",
      "gastos",
      "compras",
      "cartoes",
      "historico",
      "configuracoes",
      "ajuda",
    ]);
    expect(new Set(icons).size).toBe(NAV_ITEMS.length);
  });

  it("inclui a rota de lista de compras", () => {
    expect(NAV_ITEMS).toContainEqual({
      href: "/compras",
      label: "Lista de compras",
      icon: "compras",
    });
    expect(isActivePath("/compras", "/compras")).toBe(true);
  });

  it("inclui a rota de configurações", () => {
    expect(NAV_ITEMS).toContainEqual({
      href: "/configuracoes",
      label: "Configurações",
      icon: "configuracoes",
    });
    expect(isActivePath("/configuracoes", "/configuracoes")).toBe(true);
  });

  it("inclui a Ajuda como último item", () => {
    expect(NAV_ITEMS.at(-1)).toEqual({
      href: "/ajuda",
      label: "Ajuda",
      icon: "ajuda",
    });
    expect(isActivePath("/ajuda", "/ajuda")).toBe(true);
  });

  it("todos os icones de NAV_ITEMS existem no mapa de SVGs", () => {
    expect(NAV_ITEMS).toHaveLength(9);
    for (const item of NAV_ITEMS) {
      expect(Object.keys(NAV_ICONS)).toContain(item.icon);
      expect(NAV_ICONS[item.icon]).toBeDefined();
    }
  });
});

describe("MOBILE_TABS (barra inferior do celular)", () => {
  it("tem exatamente 4 atalhos, começando pela raiz, sem repetição", () => {
    expect(MOBILE_TABS).toHaveLength(4);
    expect(MOBILE_TABS[0]?.href).toBe("/");
    expect(new Set(MOBILE_TABS.map((tab) => tab.href)).size).toBe(
      MOBILE_TABS.length,
    );
  });

  it("todo atalho existe na navegação principal com o mesmo ícone", () => {
    for (const tab of MOBILE_TABS) {
      expect(
        NAV_ITEMS.some(
          (item) => item.href === tab.href && item.icon === tab.icon,
        ),
      ).toBe(true);
      expect(Object.keys(NAV_ICONS)).toContain(tab.icon);
    }
  });

  it("rótulos são curtos o bastante para a barra inferior", () => {
    for (const tab of MOBILE_TABS) {
      expect(tab.label.length).toBeLessThanOrEqual(8);
    }
  });

  it("atalhos resolvem a rota ativa com isActivePath", () => {
    expect(isActivePath("/gastos", MOBILE_TABS[1]?.href ?? "")).toBe(true);
    expect(isActivePath("/compras", MOBILE_TABS[3]?.href ?? "")).toBe(false);
  });
});

describe("isActivePath", () => {
  it("usa correspondência exata para a raiz", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/entradas", "/")).toBe(false);
  });

  it("mantém a seção ativa em subrotas", () => {
    expect(isActivePath("/entradas/123", "/entradas")).toBe(true);
    expect(isActivePath("/entradas", "/entradas")).toBe(true);
  });

  it("não ativa uma seção para outra rota", () => {
    expect(isActivePath("/entradas", "/gastos")).toBe(false);
  });

  it("não confunde prefixos parecidos", () => {
    expect(isActivePath("/entradas-arquivadas", "/entradas")).toBe(false);
  });
});
