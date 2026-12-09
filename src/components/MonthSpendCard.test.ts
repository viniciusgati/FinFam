import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MonthSpendCard from "./MonthSpendCard";
import ValuesVisibility from "./ValuesVisibility";
import { buildConsumptionModeView } from "@/lib/consumption-mode";

function render(overrides: Partial<Parameters<typeof MonthSpendCard>[0]> = {}) {
  const props = {
    backgroundColor: "hsl(150 40% 40%)",
    percent: 42,
    invoiceDue: "Vencimento da fatura em 10/04",
    countdownLabel: "8 dias para o fim do ciclo",
    feedback: "Você está gastando abaixo do esperado.",
    incomeCents: 500000,
    consumedCents: 210000,
    projectedCents: 300000,
    ...overrides,
  };
  return renderToStaticMarkup(createElement(MonthSpendCard, props)).replace(
    /\u00a0/g,
    " ",
  );
}

describe("MonthSpendCard (renderização)", () => {
  it("mantém todo o conteúdo do hero: percentual, vencimento e contador do ciclo", () => {
    const html = render();

    expect(html).toContain("Renda do ciclo consumida");
    expect(html).toContain("42");
    expect(html).toContain("Vencimento da fatura em 10/04");
    expect(html).toContain("Ciclo financeiro");
    expect(html).toContain("8 dias para o fim do ciclo");
  });

  it("decompõe o percentual nos valores do mês: renda, consumido, disponível e projeção", () => {
    const html = render();

    expect(html).toContain("Renda do ciclo");
    expect(html).toContain("R$ 5.000,00");
    expect(html).toContain("Já consumido");
    expect(html).toContain("R$ 2.100,00");
    expect(html).toContain("42% da renda");
    expect(html).toContain("Ainda disponível");
    expect(html).toContain("R$ 2.900,00");
    expect(html).toContain("Projeção até o fim do ciclo");
    expect(html).toContain("R$ 3.000,00");
  });

  it("nomeia o estouro quando o consumo passa a renda", () => {
    const html = render({
      percent: 120,
      consumedCents: 600000,
      projectedCents: 660000,
    });

    expect(html).toContain("Estourado em");
    expect(html).toContain("R$ 1.000,00");
    expect(html).not.toContain("Ainda disponível");
  });

  it("renderiza a barra de progresso com o percentual consumido", () => {
    const html = render();

    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="42"');
    expect(html).toContain('aria-valuetext="42% da renda consumida"');
    expect(html).toContain("width:42%");
  });

  it("limita a barra a 100% quando a renda já foi estourada", () => {
    const html = render({ percent: 120, consumedCents: 600000 });

    expect(html).toContain('aria-valuenow="100"');
    expect(html).toContain("width:100%");
    expect(html).not.toContain("width:120%");
  });

  it("aplica as classes de tipografia e padding do hero", () => {
    const html = render();

    expect(html).toContain("p-6");
    expect(html).toContain("text-5xl");
    expect(html).toContain("sm:text-7xl");
  });

  it("expõe o feedback em role=status com aria-live=polite", () => {
    const html = render();

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Você está gastando abaixo do esperado.");
  });

  it("não renderiza o selo de nível nem subtítulo de consumo duplicado", () => {
    const html = render();

    // O selo ("Ok"/"Alerta"/"Crítico") saiu do header: a situação é comunicada
    // pela cor de fundo interpolada, não por texto no card.
    expect(html).not.toContain("rounded-full bg-black/10");
    expect(html).not.toContain("não inclui contas fixas");
    expect(html).not.toContain("Consumo de");
    expect(html).not.toContain("Restam 7 dias no ciclo");
    expect(html).not.toContain("limite o gasto");
  });

  it("aceita className extra (ex.: md:col-span-2)", () => {
    const html = render({ className: "md:col-span-2" });

    expect(html).toContain("md:col-span-2");
  });

  it("mostra a projeção e o risco quando a projeção estoura a renda", () => {
    const html = render({ projectedPercent: 248, projectedRisk: true });

    expect(html).toContain("No ritmo atual: 248% até o fim do ciclo");
    expect(html).toContain("Risco de estouro");
  });

  it("mostra a projeção sem risco quando abaixo de 100%", () => {
    const html = render({ projectedPercent: 90, projectedRisk: false });

    expect(html).toContain("No ritmo atual: 90% até o fim do ciclo");
    expect(html).not.toContain("Risco de estouro");
  });

  it("não mostra projeção quando projectedPercent está ausente", () => {
    const html = render();

    expect(html).not.toContain("No ritmo atual");
  });

  it("expõe o risco em role=status com aria-live=polite", () => {
    const html = render({ projectedPercent: 248, projectedRisk: true });

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
  });

  it("leva ao glossário do ciclo e do percentual consumido", () => {
    const html = render();

    expect(html).toContain('href="/ajuda#ciclo"');
    expect(html).toContain('aria-label="Saiba mais sobre Ciclo financeiro"');
    expect(html).toContain('href="/ajuda#percentual-consumido"');
    expect(html).toContain(
      'aria-label="Saiba mais sobre % da renda consumida"',
    );
  });
});

describe("MonthSpendCard no modo VARIABLE_BUDGET", () => {
  function renderVariable(
    variableConsumedCents: number,
    remainingDays = 10,
    overrides: Partial<Parameters<typeof MonthSpendCard>[0]> = {},
  ) {
    const view = buildConsumptionModeView({
      mode: "VARIABLE_BUDGET",
      incomeCents: 200000,
      fixedExpensesCents: 50000,
      variableConsumedCents,
      projectedCents: 160000,
      remainingDays,
    });
    if (!view) throw new Error("esperava view model do modo variável");
    return render({
      percent: view.percent,
      feedback: view.feedback,
      title: view.title,
      stats: view.stats,
      ariaValueText: view.ariaValueText,
      incomeCents: 200000,
      consumedCents: 50000 + variableConsumedCents,
      projectedCents: 160000,
      ...overrides,
    });
  }

  it("mostra o cenário dentro do orçamento (60%) com os valores e a diária", () => {
    const html = renderVariable(90000);

    expect(html).toContain("Orçamento variável consumido");
    expect(html).toContain("60");
    expect(html).toContain("Orçamento variável");
    expect(html).toContain("R$ 1.500,00");
    expect(html).toContain("Consumo variável");
    expect(html).toContain("R$ 900,00");
    expect(html).toContain("Ainda disponível");
    expect(html).toContain("R$ 600,00");
    expect(html).toContain("Projeção até o fim do ciclo");
    expect(html).toContain(
      "Dentro do orçamento variável, ainda dá para gastar R$ 60,00 por dia nos 10 dias restantes.",
    );
    expect(html).toContain(
      'aria-valuetext="60% do orçamento variável consumido"',
    );
    expect(html).toContain('aria-valuenow="60"');
    expect(html).not.toContain("Renda do ciclo consumida");
  });

  it("mostra o estouro (120%) com a pausa por dia e a barra limitada a 100", () => {
    const html = renderVariable(180000);

    expect(html).toContain("120");
    expect(html).toContain("Estourado em");
    expect(html).toContain("R$ 300,00");
    expect(html).toContain(
      "Estourado em R$ 300,00. Pausa por dia R$ 30,00 por 10 dias restantes.",
    );
    expect(html).toContain(
      'aria-valuetext="120% do orçamento variável consumido"',
    );
    expect(html).toContain('aria-valuenow="100"');
    expect(html).not.toContain("width:120%");
  });

  it("renderiza o aviso de orçamento zero em role=status sem NaN/Infinity", () => {
    const view = buildConsumptionModeView({
      mode: "VARIABLE_BUDGET",
      incomeCents: 100000,
      fixedExpensesCents: 100000,
      variableConsumedCents: 50000,
      projectedCents: 120000,
      remainingDays: 10,
    });
    if (!view) throw new Error("esperava view model do modo variável");

    const html = render({
      percent: view.percent,
      feedback: view.feedback,
      title: view.title,
      stats: view.stats,
      ariaValueText: view.ariaValueText,
      statusNote: view.pausePerDayLabel ?? undefined,
    });

    expect(html).toContain(
      "Sem orçamento variável: os gastos fixos consomem toda a renda do ciclo.",
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-valuenow="0"');
    expect(html).toContain("Consumo variável");
    expect(html).toContain("R$ 500,00");
    expect(html).toContain("Estourado em");
    expect(html).toContain("Pausa por dia R$ 50,00");
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("Infinity");
  });

  it("com ritmo, exibe o veredito e o marcador do ciclo decorrido na barra", () => {
    const html = render({
      pace: {
        elapsedPercent: 60,
        inside: false,
        label: "Acima do ritmo do ciclo.",
        deltaCents: null,
        deltaLabel: null,
      },
    });

    expect(html).toContain("Acima do ritmo do ciclo.");
    // Marcador posicionado em 60% da barra.
    expect(html).toContain("left:60%");
    expect(html).toContain('role="status"');
    // Contraste no fundo colorido do card: veredito e marcador em branco.
    expect(html).toContain("text-white");
    expect(html).toContain("bg-white");
  });

  it("sem ritmo (ciclo fechado/futuro) não há marcador nem veredito", () => {
    const html = render();

    expect(html).not.toContain("Dentro do ritmo do ciclo.");
    expect(html).not.toContain("Acima do ritmo do ciclo.");
    expect(html).not.toContain("left:");
  });

  it("ritmo dentro cita o veredito verde", () => {
    const html = render({
      pace: {
        elapsedPercent: 50,
        inside: true,
        label: "Dentro do ritmo do ciclo.",
        deltaCents: null,
        deltaLabel: null,
      },
    });

    expect(html).toContain("Dentro do ritmo do ciclo.");
    expect(html).not.toContain("Acima do ritmo do ciclo.");
  });

  it("acima do ritmo mostra a diferença em vermelho no mesmo status", () => {
    const html = render({
      pace: {
        elapsedPercent: 60,
        inside: false,
        label: "Acima do ritmo do ciclo.",
        deltaCents: 55000,
        deltaLabel: "R$ 550,00 acima do ritmo até hoje",
      },
    });

    expect(html).toContain("R$ 550,00 acima do ritmo até hoje");
    expect(html).toContain("bg-status-danger");
    expect(html).not.toContain("abaixo do ritmo até hoje");
  });

  it("abaixo do ritmo mostra a diferença no tom neutro, sem vermelho", () => {
    const html = render({
      pace: {
        elapsedPercent: 60,
        inside: true,
        label: "Dentro do ritmo do ciclo.",
        deltaCents: -50000,
        deltaLabel: "R$ 500,00 abaixo do ritmo até hoje",
      },
    });

    expect(html).toContain("R$ 500,00 abaixo do ritmo até hoje");
    expect(html).not.toContain("bg-status-danger");
    expect(html).toContain("bg-white/15");
  });

  it("sem diferença exibe só o veredito, sem texto de valor", () => {
    const html = render({
      pace: {
        elapsedPercent: 60,
        inside: false,
        label: "Acima do ritmo do ciclo.",
        deltaCents: 0,
        deltaLabel: null,
      },
    });

    expect(html).toContain("Acima do ritmo do ciclo.");
    expect(html).not.toContain("acima do ritmo até hoje");
    expect(html).not.toContain("abaixo do ritmo até hoje");
  });
});

describe("MonthSpendCard (valores ocultos no dashboard)", () => {
  it("mascara os R$ dentro do provider e mantém os percentuais visíveis", () => {
    const html = renderToStaticMarkup(
      createElement(
        ValuesVisibility,
        null,
        createElement(MonthSpendCard, {
          backgroundColor: "hsl(150 40% 40%)",
          percent: 42,
          invoiceDue: "Vencimento da fatura em 10/04",
          countdownLabel: "8 dias para o fim do ciclo",
          feedback: "Você está gastando abaixo do esperado.",
          incomeCents: 500000,
          consumedCents: 210000,
          projectedCents: 300000,
        }),
      ),
    ).replace(/\u00a0/g, " ");

    expect(html).toContain('data-values-hidden="true"');
    expect(html).toContain("R$ ****");
    expect(html).not.toContain("R$ 5.000,00");
    expect(html).not.toContain("R$ 2.100,00");
    // Indicadores derivados seguem visíveis.
    expect(html).toContain("42% da renda");
    expect(html).toContain("Ciclo financeiro");
    expect(html).toContain('aria-valuetext="42% da renda consumida"');
  });
});

describe("MonthSpendCard (riscos por cartão)", () => {
  const MARKERS = [
    {
      id: "c1",
      name: "Nubank",
      color: "#dc2626",
      title: "Nubank",
      elapsedPercent: 67,
      chipLabel: "Nubank · fatura fecha dia 05/12 · em 2 dias",
    },
    {
      id: "c2",
      name: "Inter",
      color: "#ca8a04",
      title: "Inter",
      elapsedPercent: 43,
      chipLabel: "Inter · fatura fecha dia 10/12 · em 7 dias",
    },
  ];

  it("um marcador por cartão na barra, na cor dele, na posição do fechamento no ciclo", () => {
    const html = render({ cardCycleMarkers: MARKERS });

    expect(html).toContain("left:67%");
    expect(html).toContain("left:43%");
    expect(html).toContain("background-color:#dc2626");
    expect(html).toContain("background-color:#ca8a04");
  });

  it("o hover do marcador do cartão mostra o nome; o do ciclo, a posição", () => {
    const html = render({
      cardCycleMarkers: MARKERS,
      pace: {
        elapsedPercent: 60,
        inside: false,
        label: "Acima do ritmo do ciclo.",
        deltaCents: null,
        deltaLabel: null,
      },
    });

    expect(html).toContain('title="Nubank"');
    expect(html).toContain('title="Inter"');
    expect(html).toContain('title="Posição no ciclo atual."');
  });

  it("chip por cartão na cor dele, com rótulo exato e contraste automático", () => {
    const html = render({ cardCycleMarkers: MARKERS });

    expect(html).toContain("Nubank · fatura fecha dia 05/12 · em 2 dias");
    expect(html).toContain("Inter · fatura fecha dia 10/12 · em 7 dias");
    // O texto do chip usa a cor de texto de maior contraste sobre a cor do cartão.
    expect(html).toContain("color:#ffffff");
    expect(html).toContain("color:#000000");
  });

  it("sem marcadores não há chip nem tick colorido", () => {
    const html = render();

    expect(html).not.toContain("fatura fecha dia");
    expect(html).not.toContain("left:");
  });
});

describe("MonthSpendCard (tendência do herói)", () => {
  it("sem trend não renderiza o sparkline", () => {
    const html = render();

    expect(html).not.toContain("<polyline");
    expect(html).not.toContain("Tendência");
  });

  it("com trend renderiza o sparkline decorativo com o ponto do ciclo atual", () => {
    const html = render({ trend: [40, 55, 60, 42] });

    expect(html).toContain("<polyline");
    expect(html).toContain("Tendência");
    expect(html).toContain("points=");
    expect(html).toContain("<circle");
    // Decorativo: o significado fica no feedback comparativo do rodapé.
    expect(html).toContain('aria-hidden="true"');
  });

  it("não desenha com menos de 2 pontos (sem divisão por zero)", () => {
    const html = render({ trend: [42] });

    expect(html).not.toContain("<polyline");
    expect(html).not.toContain("Tendência");
  });

  it("aceita estouros acima de 100% normalizando a escala", () => {
    const html = render({ trend: [60, 90, 120] });

    expect(html).toContain("<polyline");
    // Escala normaliza pelo máximo (≥100): o último ponto (120) não "fura".
    expect(html).not.toContain("NaN");
  });
});
