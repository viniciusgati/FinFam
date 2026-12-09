import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "./glossary";
import { NAV_ITEMS } from "./navigation";
import {
  HELP_GETTING_STARTED,
  HELP_GETTING_STARTED_TITLE,
  HELP_GLOSSARY_ID,
  HELP_GLOSSARY_TITLE,
  HELP_INDEX_ID,
  HELP_INDEX_TITLE,
  HELP_LABELS,
  HELP_SECTION_IDS,
  HELP_SECTION_PREFIX,
  HELP_SECTIONS,
  HELP_TITLE,
  getHelpSection,
  helpSectionAnchor,
  type HelpSectionId,
} from "./help";

const SCREENS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../public/docs/screens",
);

const EXPECTED_IDS: HelpSectionId[] = [
  "login",
  "dashboard",
  "entradas",
  "saidas",
  "gastos",
  "compras",
  "cartoes",
  "historico",
  "configuracoes",
  "ajuda",
  "offline",
];

describe("HELP_SECTIONS", () => {
  it("lista as 11 telas na ordem do manual", () => {
    expect(HELP_SECTIONS.map((section) => section.id)).toEqual(EXPECTED_IDS);
    expect(HELP_SECTION_IDS).toEqual(EXPECTED_IDS);
  });

  it("não anuncia 'Saiba mais' em Saídas fixas, tela que não renderiza o link", () => {
    const section = getHelpSection("saidas");

    expect(section.actions.map((action) => action.label)).toEqual([
      "Cadastrar saída / Salvar alterações",
      "Desativar / Reativar",
    ]);

    const text = section.actions
      .map((action) => `${action.label} ${action.description}`)
      .join(" ");
    expect(text).not.toContain("glossário");
    expect(text).not.toContain("Saiba mais");
  });

  it("cobre exatamente as rotas da navegação + login + offline", () => {
    const expected = new Set([
      ...NAV_ITEMS.map((item) => item.href),
      "/login",
      "/offline",
    ]);
    const actual = new Set(HELP_SECTIONS.map((section) => section.route));
    expect(actual).toEqual(expected);
  });

  it("não repete id, rota nem print", () => {
    const ids = HELP_SECTIONS.map((section) => section.id);
    const routes = HELP_SECTIONS.map((section) => section.route);
    const screenshots = HELP_SECTIONS.flatMap((section) =>
      section.screenshots.map((shot) => shot.src),
    );

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(routes).size).toBe(routes.length);
    expect(new Set(screenshots).size).toBe(screenshots.length);
  });

  it("preenche todos os textos obrigatórios de cada seção", () => {
    for (const section of HELP_SECTIONS) {
      expect(section.title.trim().length, section.id).toBeGreaterThan(0);
      expect(section.route.trim().length, section.id).toBeGreaterThan(0);
      expect(section.purpose.trim().length, section.id).toBeGreaterThan(0);
      expect(section.access.trim().length, section.id).toBeGreaterThan(0);
      expect(section.tip.trim().length, section.id).toBeGreaterThan(0);
      expect(section.steps.length, section.id).toBeGreaterThanOrEqual(3);
      expect(section.fields.length, section.id).toBeGreaterThan(0);
      expect(section.actions.length, section.id).toBeGreaterThan(0);
      expect(section.emptyStates.length, section.id).toBeGreaterThan(0);
      expect(section.errorStates.length, section.id).toBeGreaterThan(0);
      expect(section.screenshots.length, section.id).toBeGreaterThanOrEqual(1);

      for (const step of section.steps) {
        expect(step.trim().length, `${section.id} passo`).toBeGreaterThan(0);
      }
      for (const field of [...section.fields, ...section.actions]) {
        expect(field.label.trim().length, section.id).toBeGreaterThan(0);
        expect(field.description.trim().length, section.id).toBeGreaterThan(0);
      }
    }
  });

  it("traz prints locais, descritivos e com dimensões positivas", () => {
    for (const section of HELP_SECTIONS) {
      for (const shot of section.screenshots) {
        expect(shot.src.startsWith("/docs/screens/"), shot.src).toBe(true);
        expect(shot.src.endsWith(".png"), shot.src).toBe(true);
        expect(shot.src).not.toMatch(/https?:\/\//);
        expect(shot.alt.trim().length, shot.src).toBeGreaterThan(0);
        expect(shot.width, shot.src).toBeGreaterThan(0);
        expect(shot.height, shot.src).toBeGreaterThan(0);
      }
    }
  });

  it("tem um arquivo PNG válido para cada print", () => {
    for (const section of HELP_SECTIONS) {
      for (const shot of section.screenshots) {
        const file = path.join(
          SCREENS_DIR,
          shot.src.replace("/docs/screens/", ""),
        );
        expect(existsSync(file), shot.src).toBe(true);

        const bytes = readFileSync(file);
        const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        expect([...bytes.subarray(0, 8)], shot.src).toEqual(signature);
      }
    }
  });

  it("descreve o recorte mobile real: índice do manual em 390×844", () => {
    const ajuda = HELP_SECTIONS.find((section) => section.id === "ajuda");
    if (!ajuda) throw new Error("esperava a seção de ajuda");
    const mobile = ajuda.screenshots.find(
      (shot) => shot.src === "/docs/screens/ajuda-mobile.png",
    );
    if (!mobile) throw new Error("esperava o print mobile de /ajuda");

    // O alt precisa citar o índice — é o que o recorte mostra (e prova a
    // quebra do índice em linhas no celular).
    expect(mobile.width).toBe(390);
    expect(mobile.height).toBe(844);
    expect(mobile.alt.toLowerCase()).toContain("índice");

    // O procedimento de regeneração deve registrar a rolagem até a âncora,
    // senão o print mobile volta a mostrar só o topo e o alt mente.
    const docPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../docs/PRINTS_AJUDA.md",
    );
    const doc = readFileSync(docPath, "utf8");
    expect(doc).toContain("ajuda-mobile.png");
    expect(doc).toContain("#indice-manual");
  });

  it("cadastra os 12 prints esperados", () => {
    const sources = HELP_SECTIONS.flatMap((section) =>
      section.screenshots.map((shot) => shot.src),
    );
    expect(sources.sort()).toEqual(
      [
        "ajuda-mobile.png",
        "ajuda.png",
        "cartoes.png",
        "compras.png",
        "configuracoes.png",
        "dashboard.png",
        "entradas.png",
        "gastos.png",
        "historico.png",
        "login.png",
        "offline.png",
        "saidas.png",
      ]
        .map((file) => `/docs/screens/${file}`)
        .sort(),
    );
  });
});

describe("HELP_GETTING_STARTED", () => {
  it("explica navegação, instalação, saída e tema", () => {
    expect(HELP_GETTING_STARTED_TITLE).toBe("Antes de começar");
    expect(HELP_GETTING_STARTED.length).toBeGreaterThanOrEqual(4);
    for (const item of HELP_GETTING_STARTED) {
      expect(item.label.trim().length).toBeGreaterThan(0);
      expect(item.description.trim().length).toBeGreaterThan(0);
    }
    const text = HELP_GETTING_STARTED.map(
      (item) => `${item.label} ${item.description}`,
    ).join(" ");
    expect(text).toContain("Mais");
    expect(text).toContain("Instalar app");
    expect(text).toContain("Sair");
    expect(text).toContain("tema");
  });
});

describe("constantes do manual", () => {
  it("expõe os títulos e âncoras estáveis", () => {
    expect(HELP_TITLE).toBe("Ajuda");
    expect(HELP_INDEX_ID).toBe("indice-manual");
    expect(HELP_INDEX_TITLE).toBe("Índice do manual");
    expect(HELP_GLOSSARY_ID).toBe("glossario");
    expect(HELP_GLOSSARY_TITLE).toBe("Glossário");
    expect(HELP_SECTION_PREFIX).toBe("tela-");
  });

  it("traz os rótulos exatos usados na UI", () => {
    expect(HELP_LABELS).toEqual({
      purpose: "Objetivo",
      access: "Como acessar",
      steps: "Passo a passo",
      fields: "Campos e ações",
      states: "Estados vazios e de erro",
      empty: "Estado vazio",
      error: "Erro",
      tip: "Dica",
      backToIndex: "Voltar ao índice",
      route: "Rota",
    });
  });
});

describe("helpSectionAnchor", () => {
  it("monta a âncora da seção", () => {
    expect(helpSectionAnchor("dashboard")).toBe("tela-dashboard");
    expect(helpSectionAnchor("login")).toBe("tela-login");
  });

  it("nunca colide com um termo do glossário", () => {
    const glossaryIds = new Set<string>(GLOSSARY.map((term) => term.id));
    for (const id of HELP_SECTION_IDS) {
      expect(glossaryIds.has(helpSectionAnchor(id))).toBe(false);
      expect(glossaryIds.has(id)).toBe(false);
    }
  });
});

describe("getHelpSection", () => {
  it("encontra a seção pelo id", () => {
    expect(getHelpSection("cartoes").title).toBe("Cartões");
  });

  it("lança para um id inválido", () => {
    expect(() => getHelpSection("inexistente" as HelpSectionId)).toThrow(Error);
  });
});
