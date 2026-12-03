"use client";

import { useEffect, useState } from "react";
import { countUpProgress } from "@/lib/count-up";

const DEFAULT_DURATION_MS = 900;

export interface CountUpProps {
  /** Valor final exibido (o SSR sempre renderiza o valor final). */
  value: number;
  /** Duração da animação em ms (cliente). Default: 900. */
  durationMs?: number;
  className?: string;
}

/**
 * Número que conta de 0 até `value` no cliente (requestAnimationFrame +
 * `countUpProgress`). O markup estático (SSR e testes) é o valor final — a
 * animação só roda no cliente, respeitando `prefers-reduced-motion`, e a
 * hidratação começa no valor final (sem mismatch).
 */
export default function CountUp({
  value,
  durationMs = DEFAULT_DURATION_MS,
  className,
}: CountUpProps) {
  const [displayed, setDisplayed] = useState(value);

  useEffect(() => {
    if (value === 0) return;
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    );
    if (reduceMotion?.matches) return;

    let frame = 0;
    let startedAt = 0;
    const step = (now: number): void => {
      if (startedAt === 0) startedAt = now;
      const progress = countUpProgress(now - startedAt, durationMs);
      setDisplayed(Math.round(progress * value));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      } else {
        setDisplayed(value);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs]);

  return <span className={className}>{displayed}</span>;
}
