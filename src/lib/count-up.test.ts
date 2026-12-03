import { describe, expect, it } from "vitest";
import { countUpProgress } from "./count-up";

describe("countUpProgress", () => {
  it("começa em 0 antes do início da animação", () => {
    expect(countUpProgress(0, 900)).toBe(0);
    expect(countUpProgress(-5, 900)).toBe(0);
  });

  it("termina em 1 exato no fim e trava depois", () => {
    expect(countUpProgress(900, 900)).toBe(1);
    expect(countUpProgress(2000, 900)).toBe(1);
  });

  it("duração inválida (<= 0) termina imediatamente", () => {
    expect(countUpProgress(10, 0)).toBe(1);
    expect(countUpProgress(10, -1)).toBe(1);
  });

  it("ease-out acelera o início: metade do tempo já passou de meio", () => {
    expect(countUpProgress(450, 900)).toBeGreaterThan(0.5);
    expect(countUpProgress(450, 900)).toBeLessThan(1);
  });

  it("progride de forma monótona", () => {
    let previous = countUpProgress(0, 900);
    for (let ms = 50; ms <= 900; ms += 50) {
      const current = countUpProgress(ms, 900);
      expect(current).toBeGreaterThanOrEqual(previous);
      previous = current;
    }
  });

  it("nunca sai do intervalo [0, 1] em valores limítrofes", () => {
    for (const ms of [-1, 0, 1, 449, 450, 451, 899, 900, 5000]) {
      const progress = countUpProgress(ms, 900);
      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(1);
    }
  });
});
