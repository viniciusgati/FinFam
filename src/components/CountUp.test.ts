import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CountUp from "./CountUp";

function render(props: {
  value: number;
  durationMs?: number;
  className?: string;
}): string {
  return renderToStaticMarkup(createElement(CountUp, props));
}

describe("CountUp (markup estático)", () => {
  it("renderiza o valor final no SSR (a animação é só no cliente)", () => {
    expect(render({ value: 42 })).toContain(">42<");
    expect(render({ value: 100 })).toContain(">100<");
  });

  it("valor 0 renderiza 0", () => {
    expect(render({ value: 0 })).toContain(">0<");
  });

  it("aplica a className recebida no span", () => {
    const html = render({ value: 42, className: "text-5xl tabular-nums" });

    expect(html).toContain("text-5xl");
    expect(html).toContain("tabular-nums");
    expect(html).toContain(">42<");
  });
});
