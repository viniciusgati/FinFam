import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MOBILE_TABS, NAV_ITEMS } from "@/lib/navigation";
import AppNav from "./AppNav";

vi.mock("next/navigation", () => ({
  usePathname: () => "/gastos",
}));

function render(props: { initialExpanded?: boolean } = {}): string {
  return renderToStaticMarkup(createElement(AppNav, props));
}

function linkSlice(html: string, href: string): string {
  const hrefIndex = html.indexOf(`href="${href}"`);
  expect(hrefIndex).toBeGreaterThanOrEqual(0);
  const start = html.lastIndexOf("<a", hrefIndex);
  const end = html.indexOf("</a>", hrefIndex);
  return html.slice(start, end + "</a>".length);
}

/** Link da rail lateral (≥768px): última ocorrência do href no documento. */
function railLinkSlice(html: string, href: string): string {
  const hrefIndex = html.lastIndexOf(`href="${href}"`);
  expect(hrefIndex).toBeGreaterThanOrEqual(0);
  const start = html.lastIndexOf("<a", hrefIndex);
  const end = html.indexOf("</a>", hrefIndex);
  return html.slice(start, end + "</a>".length);
}

function buttonSlice(html: string, marker: string): string {
  const markerIndex = html.indexOf(marker);
  expect(markerIndex).toBeGreaterThanOrEqual(0);
  const start = html.lastIndexOf("<button", markerIndex);
  const end = html.indexOf(">", markerIndex) + 1;
  return html.slice(start, end);
}

describe("AppNav (markup estático)", () => {
  it("barra inferior mobile: atalhos com ícone e rótulo curto + botão Mais", () => {
    const html = render();

    expect(html).toContain('aria-label="Atalhos"');
    expect(html).toContain("md:hidden");
    // O "Mais" usa o mesmo padrão SVG do resto da navegação (sem glifo de
    // texto ☰, que destoava dos ícones desenhados).
    expect(html).not.toContain("☰");
    expect(html).toContain("Abrir menu");
    expect(html).toContain('aria-controls="app-menu"');
    expect(html).not.toContain('aria-pressed="true"');

    for (const tab of MOBILE_TABS) {
      const link = linkSlice(html, tab.href);
      expect(link).toContain(`>${tab.label}</a>`);
      expect(link).toContain("<svg");
    }
  });

  it("aba ativa da barra inferior ganha aria-current e destaque esmeralda", () => {
    const html = render();
    const tab = linkSlice(html, "/gastos");

    expect(tab).toContain('aria-current="page"');
    expect(tab).toContain("dark:text-primary-hover");

    const inactive = linkSlice(html, "/");
    expect(inactive).not.toContain('aria-current="page"');
  });

  it("botão Mais: aria-expanded=false fechado; menu completo tem Fechar menu", () => {
    const html = render();
    const button = buttonSlice(html, "Abrir menu");

    expect(button).toContain('aria-expanded="false"');
    expect(html).toContain("Fechar menu");
  });

  it("menu expandido (padrão): md:w-64, ícone + rótulo visíveis nos 9 itens", () => {
    const html = render();

    expect(html).toContain("md:w-64");
    expect(html).toContain("md:sticky");
    expect(html).toContain("md:p-4");
    for (const item of NAV_ITEMS) {
      const link = railLinkSlice(html, item.href);
      expect(link).toContain(`title="${item.label}"`);
      expect(link).toContain(`>${item.label}</span>`);
      expect(link).not.toContain("md:sr-only");
    }
    expect((html.match(/<svg/g) ?? []).length).toBe(17); // 9 itens + colapsar + 4 abas + Mais + 2 marcas
  });

  it("menu colapsado: md:w-16, rótulos só em md:sr-only com title, ícone visível", () => {
    const html = render({ initialExpanded: false });

    expect(html).toContain("md:w-16");
    expect(html).not.toContain("md:w-64");
    for (const item of NAV_ITEMS) {
      const link = railLinkSlice(html, item.href);
      expect(link).toContain(`title="${item.label}"`);
      expect(link).toContain(`md:sr-only">${item.label}</span>`);
      expect(link).toContain("<svg");
    }
    expect((html.match(/<svg/g) ?? []).length).toBe(17); // 9 itens + expandir + 4 abas + Mais + 2 marcas
  });

  it("rota ativa mantém borda esmeralda, fundo e aria-current também colapsada", () => {
    const html = render({ initialExpanded: false });
    const active = railLinkSlice(html, "/gastos");

    expect(active).toContain('aria-current="page"');
    expect(active).toContain("border-primary");
    expect(active).toContain("bg-primary/15");
    expect(active).toContain('title="Gastos avulsos"');

    const inactive = railLinkSlice(html, "/");
    expect(inactive).not.toContain('aria-current="page"');
    expect(inactive).toContain('title="Dashboard"');
  });

  it("menu expandido: controle tem aria-expanded=true, aria-controls e nome Recolher menu", () => {
    const html = render({ initialExpanded: true });
    const button = buttonSlice(html, 'title="Recolher menu"');

    expect(button).toContain('aria-expanded="true"');
    expect(button).toContain('aria-controls="app-menu"');
    expect(button).toContain("Recolher menu");
    expect(html).toContain('<span class="sr-only">Recolher menu</span>');
    expect(html).not.toContain("Fixar menu");
    expect(html).not.toContain("Desfixar menu");
  });

  it("menu recolhido: controle tem aria-expanded=false, aria-controls e nome Expandir menu", () => {
    const html = render({ initialExpanded: false });
    const button = buttonSlice(html, 'title="Expandir menu"');

    expect(button).toContain('aria-expanded="false"');
    expect(button).toContain('aria-controls="app-menu"');
    expect(button).toContain("Expandir menu");
    expect(html).toContain('<span class="sr-only">Expandir menu</span>');
    expect(html).not.toContain("Fixar menu");
    expect(html).not.toContain("Desfixar menu");
  });

  it("fecha o menu mobile ao pressionar Escape (regressão #373)", () => {
    const source = readFileSync(
      new URL("./AppNav.tsx", import.meta.url),
      "utf8",
    );

    expect(source).toContain('event.key === "Escape"');
    expect(source).toContain('document.addEventListener("keydown"');
    expect(source).toContain("setOpen(false)");
  });

  it("escolher um item fecha o menu completo do celular (menu não fechava sozinho)", () => {
    const source = readFileSync(
      new URL("./AppNav.tsx", import.meta.url),
      "utf8",
    );

    // Cada link do menu fecha o overlay no clique: sem isso a nova página
    // ficava coberta pelo menu, obrigando a usar o botão "Fechar menu".
    expect(source).toContain('onClick={() => setOpen(false)}');
    // Qualquer troca de rota com o menu aberto também fecha (voltar/avançar).
    expect(source).toContain("setOpen(false);\n  }, [pathname]);");
  });
});
