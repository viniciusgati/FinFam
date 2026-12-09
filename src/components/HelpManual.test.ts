import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HelpManual from "./HelpManual";
import { GLOSSARY, glossaryHref } from "@/lib/glossary";
import {
  HELP_GETTING_STARTED_TITLE,
  HELP_GLOSSARY_ID,
  HELP_INDEX_ID,
  HELP_LABELS,
  HELP_SECTIONS,
  helpSectionAnchor,
} from "@/lib/help";

function render() {
  return renderToStaticMarkup(createElement(HelpManual)).replace(
    /\u00a0/g,
    " ",
  );
}

describe("HelpManual (renderização)", () => {
  it("tem um único h1 e abre com o bloco Antes de começar", () => {
    const html = render();

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Ajuda");
    expect(html).toContain(HELP_GETTING_STARTED_TITLE);
    expect(html).toContain("dados de exemplo");
  });

  it("renderiza o índice do manual com uma âncora por seção e o glossário", () => {
    const html = render();

    expect(html).toContain(`id="${HELP_INDEX_ID}"`);
    expect(html).toContain('aria-label="Índice do manual"');
    for (const section of HELP_SECTIONS) {
      expect(html).toContain(`href="#${helpSectionAnchor(section.id)}"`);
      expect(html).toContain(`id="${helpSectionAnchor(section.id)}"`);
      expect(html).toContain(
        `aria-labelledby="${helpSectionAnchor(section.id)}-titulo"`,
      );
    }
    expect(html).toContain(`href="#${HELP_GLOSSARY_ID}"`);
    expect(html).toContain(`id="${HELP_GLOSSARY_ID}"`);
  });

  it("usa a hierarquia de títulos e os rótulos exatos das subseções", () => {
    const html = render();

    for (const label of [
      HELP_LABELS.purpose,
      HELP_LABELS.access,
      HELP_LABELS.steps,
      HELP_LABELS.fields,
      HELP_LABELS.states,
      HELP_LABELS.tip,
    ]) {
      expect(html).toContain(`>${label}</h3>`);
    }
    expect(html).toContain(HELP_LABELS.backToIndex);
    expect(html).toContain(HELP_LABELS.empty);
    expect(html).toContain(HELP_LABELS.error);
    // "Antes de começar" + índice + uma seção por tela + glossário.
    expect(html.match(/<h2[ >]/g)).toHaveLength(HELP_SECTIONS.length + 3);
  });

  it("mostra cada print em figure/figcaption com alt e lazily", () => {
    const html = render();

    for (const section of HELP_SECTIONS) {
      for (const shot of section.screenshots) {
        expect(html).toContain(`src="${shot.src}"`);
        expect(html).toContain(`alt="${shot.alt}"`);
        expect(html).toContain(`width="${shot.width}"`);
        expect(html).toContain(`height="${shot.height}"`);
        expect(html).toContain(shot.caption ?? shot.alt);
      }
    }
    expect(html).toContain("<figure");
    expect(html).toContain("<figcaption");
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).not.toContain('src="http://');
    expect(html).not.toContain('src="https://');
  });

  it("mantém o glossário com índices e links diretos dos 10 termos", () => {
    const html = render();

    expect(html).toContain('aria-label="Índice do glossário"');
    expect(html).toContain(
      "Glossário dos conceitos usados no FinFam. Toque em um termo para ver a definição e um exemplo.",
    );
    for (const term of GLOSSARY) {
      expect(html).toContain(`id="${term.id}"`);
      expect(html).toContain(`href="#${term.id}"`);
      expect(html).toContain(`href="${glossaryHref(term.id)}"`);
      expect(html).toContain(term.term);
      expect(html).toContain(term.definition);
      expect(html).toContain(term.example);
      expect(html).toContain("Link direto para este termo");
    }
  });

  it("não usa IDs de seção que colidam com termos do glossário", () => {
    const html = render();
    for (const term of GLOSSARY) {
      expect(html).not.toContain(`id="tela-${term.id}"`);
      expect(html).not.toContain(`id="tela-${term.id}-titulo"`);
    }
  });
});
