import { describe, expect, it } from "vitest";
import { monthPace, monthPaceCardView } from "./month-pace";
import { formatCents } from "./money";

const nbsp = (value: string) => value.replace(/\u00a0/g, " ");

describe("monthPace", () => {
  it("dia 15 de um mês de 30 dias = 50% decorrido", () => {
    const pace = monthPace({
      incomeCents: 1000000,
      consumedCents: 420000,
      elapsedDays: 15,
      daysInMonth: 30,
    });

    expect(pace.elapsedPercent).toBe(50);
    expect(pace.percent).toBe(42);
    expect(pace.hasData).toBe(true);
  });

  it("arredonda o percentual consumido e o decorrido", () => {
    // 1/3 do mês decorrido → 33%; consumo de um terço da renda → 33%.
    const pace = monthPace({
      incomeCents: 300000,
      consumedCents: 100000,
      elapsedDays: 10,
      daysInMonth: 30,
    });
    expect(pace.elapsedPercent).toBe(33);
    expect(pace.percent).toBe(33);

    // Dia 1 de 28 → 4% (arredondamento de 3,57).
    expect(
      monthPace({
        incomeCents: 100000,
        consumedCents: 0,
        elapsedDays: 1,
        daysInMonth: 28,
      }).elapsedPercent,
    ).toBe(4);
  });

  it("meses de 28–31 dias fecham em 100% no último dia", () => {
    for (const daysInMonth of [28, 29, 30, 31]) {
      expect(
        monthPace({
          incomeCents: 100000,
          consumedCents: 0,
          elapsedDays: daysInMonth,
          daysInMonth,
        }).elapsedPercent,
      ).toBe(100);
    }
  });

  it("sem renda o percentual é null (sem NaN/Infinity)", () => {
    const pace = monthPace({
      incomeCents: 0,
      consumedCents: 50000,
      elapsedDays: 15,
      daysInMonth: 30,
    });

    expect(pace.percent).toBeNull();
    expect(pace.hasData).toBe(true);
  });

  it("sem renda e sem consumo é no-data", () => {
    expect(
      monthPace({
        incomeCents: 0,
        consumedCents: 0,
        elapsedDays: 15,
        daysInMonth: 30,
      }).hasData,
    ).toBe(false);
  });

  it("clamp de dias: 0 e além do fim do mês não estouram", () => {
    expect(
      monthPace({
        incomeCents: 100000,
        consumedCents: 0,
        elapsedDays: 0,
        daysInMonth: 30,
      }).elapsedPercent,
    ).toBe(0);
    expect(
      monthPace({
        incomeCents: 100000,
        consumedCents: 0,
        elapsedDays: 45,
        daysInMonth: 30,
      }).elapsedPercent,
    ).toBe(100);
  });
});

describe("monthPaceCardView", () => {
  it("dentro do ritmo: textos exatos no dia 15 de 30", () => {
    const view = monthPaceCardView(
      monthPace({
        incomeCents: 1000000,
        consumedCents: 420000,
        elapsedDays: 15,
        daysInMonth: 30,
      }),
      {
        incomeCents: 1000000,
        consumedCents: 420000,
        elapsedDays: 15,
        daysInMonth: 30,
      },
    );

    expect(view.state).toBe("inside");
    expect(view.title).toBe("Consumo do mês calendário");
    expect(view.percentLabel).toBe("42% da renda do mês consumida");
    expect(nbsp(view.elapsedLabel)).toBe("Mês decorrido: 50% · dia 15 de 30");
    expect(nbsp(view.incomeLabel)).toBe(
      nbsp(`Renda do mês: ${formatCents(1000000)}`),
    );
    expect(nbsp(view.consumedLabel)).toBe(
      nbsp(`Consumido do mês: ${formatCents(420000)}`),
    );
    expect(view.paceLabel).toBe("Dentro do ritmo do mês.");
    expect(nbsp(view.ariaLabel)).toBe(
      "Consumo do mês calendário: 42% da renda do mês consumida. Mês decorrido: 50% · dia 15 de 30. Dentro do ritmo do mês.",
    );
  });

  it("acima do ritmo quando o consumo passa o mês decorrido", () => {
    const input = {
      incomeCents: 1000000,
      consumedCents: 700000,
      elapsedDays: 10,
      daysInMonth: 30,
    };
    const view = monthPaceCardView(monthPace(input), input);

    expect(view.state).toBe("above");
    expect(view.percentLabel).toBe("70% da renda do mês consumida");
    expect(nbsp(view.elapsedLabel)).toBe("Mês decorrido: 33% · dia 10 de 30");
    expect(view.paceLabel).toBe("Acima do ritmo do mês.");
  });

  it("empate (consumo = mês decorrido) é dentro do ritmo", () => {
    const input = {
      incomeCents: 1000000,
      consumedCents: 500000,
      elapsedDays: 15,
      daysInMonth: 30,
    };
    const view = monthPaceCardView(monthPace(input), input);

    expect(view.percent).toBe(50);
    expect(view.elapsedPercent).toBe(50);
    expect(view.state).toBe("inside");    expect(view.paceLabel).toBe("Dentro do ritmo do mês.");
  });

  it("sem dados: rótulo de percentual vazio e sem linha de ritmo", () => {
    const input = {
      incomeCents: 0,
      consumedCents: 0,
      elapsedDays: 5,
      daysInMonth: 30,
    };
    const view = monthPaceCardView(monthPace(input), input);

    expect(view.state).toBe("no-data");
    expect(view.percentLabel).toBe("Sem dados do mês");
    expect(view.percent).toBeNull();
    expect(view.paceLabel).toBe("");
    expect(nbsp(view.elapsedLabel)).toBe("Mês decorrido: 17% · dia 5 de 30");
    expect(nbsp(view.ariaLabel)).toBe(
      "Consumo do mês calendário: Sem dados do mês. Mês decorrido: 17% · dia 5 de 30.",
    );
  });

  it("sem renda mas com consumo é acima do ritmo (0% consumido < consumo)", () => {
    const input = {
      incomeCents: 0,
      consumedCents: 50000,
      elapsedDays: 15,
      daysInMonth: 30,
    };
    const view = monthPaceCardView(monthPace(input), input);

    // percent null → tratado como 0; 0 <= 50 → dentro do ritmo.
    expect(view.state).toBe("inside");
    expect(view.paceLabel).toBe("Dentro do ritmo do mês.");
    expect(nbsp(view.consumedLabel)).toBe(
      nbsp(`Consumido do mês: ${formatCents(50000)}`),
    );
  });
});
