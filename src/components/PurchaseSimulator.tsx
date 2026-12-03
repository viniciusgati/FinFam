"use client";

import { useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import { parseAmountToCents } from "@/lib/money";
import {
  simulatePurchase,
  VERDICT_LABELS,
  type PurchaseVerdict,
  type SimulatePurchaseInput,
} from "@/lib/ai/purchase-simulator";

interface PurchaseSimulatorProps {
  /** Orçamento livre restante do ciclo em centavos. */
  freeBudgetCents: number;
  /** Poder de compra por dia do ciclo em centavos (negativo se estourado). */
  dailyCents: number;
  /** Dias restantes do ciclo, contando hoje. */
  remainingDays: number;
  /** Ritmo recente de gastos avulsos por dia; `null` sem base para medir. */
  usualDailySpendCents: number | null;
  /** Meta de economia do ciclo em centavos; `null`/`0` = sem meta. */
  savingsGoalCents?: number | null;
  /** Guardado estimado do ciclo; default `0`. */
  savingsGoalSavedCents?: number;
}

type Status = "idle" | "loading" | "done";

interface SimulationResult {
  verdict: PurchaseVerdict;
  summary: string;
  impactLabel: string;
  installmentLabel: string;
  goalLabel: string;
  source: "ai" | "local";
}

interface SimulatorResponse {
  verdict?: PurchaseVerdict;
  summary?: string;
  source?: "ai" | "local";
}

const VERDICT_CLASSES: Record<PurchaseVerdict, string> = {
  ok: "border-status-ok/30 bg-status-ok/10 text-status-ok",
  cuidado: "border-status-warn/30 bg-status-warn/10 text-status-warn",
  nao: "border-status-danger/30 bg-status-danger/10 text-status-danger",
};

const INVALID_INSTALLMENTS_MESSAGE =
  "Informe um número de parcelas maior ou igual a 1";

/** Aceita apenas inteiro ≥ 1; vazio, `0`, negativo ou decimal são inválidos. */
function parseInstallments(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

export default function PurchaseSimulator({
  freeBudgetCents,
  dailyCents,
  remainingDays,
  usualDailySpendCents,
  savingsGoalCents = null,
  savingsGoalSavedCents = 0,
}: PurchaseSimulatorProps) {
  const [value, setValue] = useState("");
  const [installments, setInstallments] = useState("1");
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [failed, setFailed] = useState(false);

  const cents = parseAmountToCents(value);
  const invalid = cents === null;
  // Só acusa erro depois que o usuário digita algo inválido — no estado inicial
  // (vazio) o botão fica desabilitado, sem borda vermelha nem mensagem.
  const showValidation = value.trim().length > 0 && invalid;

  const installmentsTotal = parseInstallments(installments);
  const installmentsInvalid = installmentsTotal === null;
  // O campo já nasce válido ("1"); qualquer valor inválido digitado é acusado.
  const showInstallmentsValidation = installmentsInvalid;

  function buildInput(purchaseCents: number): SimulatePurchaseInput {
    return {
      freeBudgetCents,
      dailyCents,
      remainingDays,
      usualDailySpendCents,
      purchaseCents,
      installmentsTotal: installmentsTotal ?? 1,
      savingsGoalCents,
      savingsGoalSavedCents,
    };
  }

  function buildLocalResult(purchaseCents: number): SimulationResult {
    const simulation = simulatePurchase(buildInput(purchaseCents));
    return {
      verdict: simulation.verdict,
      summary: simulation.summary,
      impactLabel: simulation.impactLabel,
      installmentLabel: simulation.installmentLabel,
      goalLabel: simulation.goalLabel,
      source: "local",
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cents === null || installmentsTotal === null) return;

    setStatus("loading");
    setResult(null);
    setFailed(false);

    const input = buildInput(cents);

    try {
      const response = await fetch("/api/ai/purchase-simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      const data = (await response.json().catch(() => ({}))) as SimulatorResponse;
      const local = buildLocalResult(cents);
      if (!response.ok || !data.verdict) {
        setResult(local);
      } else {
        setResult({
          verdict: data.verdict,
          summary: data.summary ?? local.summary,
          impactLabel: local.impactLabel,
          installmentLabel: local.installmentLabel,
          goalLabel: local.goalLabel,
          source: data.source === "ai" && data.summary ? "ai" : "local",
        });
      }
    } catch {
      // Falha de rota/rede: mantém o veredito + justificativa locais.
      try {
        setResult(buildLocalResult(cents));
      } catch {
        setFailed(true);
      }
    } finally {
      setStatus("done");
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-6 text-left shadow-sm">
      <h2 className="text-lg font-semibold text-foreground">Posso comprar?</h2>
      <p className="text-sm text-foreground-muted">
        Veja quanto a compra reduz o seu poder de compra por dia até o fim do
        ciclo.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3" noValidate>
        <label className="flex-1 space-y-1">
          <span className="text-sm font-medium text-foreground-muted">
            Valor da compra (R$)
          </span>
          <input
            id="purchase-simulator-value"
            name="value"
            type="text"
            inputMode="decimal"
            placeholder="1.234,56"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-label="Valor da compra em reais"
            aria-invalid={showValidation}
            className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 ${
              showValidation ? "border-status-danger" : "border-border-strong"
            }`}
          />
        </label>

        <label className="w-32 space-y-1">
          <span className="text-sm font-medium text-foreground-muted">
            Número de parcelas
          </span>
          <input
            id="purchase-simulator-installments"
            name="installments"
            type="text"
            inputMode="numeric"
            value={installments}
            onChange={(event) => setInstallments(event.target.value)}
            aria-label="Número de parcelas"
            aria-invalid={showInstallmentsValidation}
            className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 ${
              showInstallmentsValidation ? "border-status-danger" : "border-border-strong"
            }`}
          />
        </label>

        <Button
          type="submit"
          variant="primary"
          disabled={invalid || installmentsInvalid || status === "loading"}
          className="px-5 py-2 text-base disabled:cursor-not-allowed disabled:opacity-40"
        >
          {status === "loading" ? "Consultando…" : "Simular"}
        </Button>
      </form>

      {showValidation && (
        <p className="text-sm text-status-danger">Informe um valor maior que zero</p>
      )}

      {showInstallmentsValidation && (
        <p className="text-sm text-status-danger">{INVALID_INSTALLMENTS_MESSAGE}</p>
      )}

      {status === "loading" && (
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-foreground-muted"
        >
          Analisando sua compra…
        </p>
      )}

      {status === "done" && failed && (
        <p role="alert" className="text-sm text-status-danger">
          Não foi possível simular agora. Tente novamente.
        </p>
      )}

      {result && (
        <div
          role="status"
          aria-live="polite"
          aria-label={`Veredito: ${VERDICT_LABELS[result.verdict]}`}
          className={`space-y-1 rounded-xl border px-4 py-3 ${VERDICT_CLASSES[result.verdict]}`}
        >
          <p className="text-base font-semibold">
            {VERDICT_LABELS[result.verdict]}
          </p>
          <p className="text-sm font-medium">{result.impactLabel}</p>
          <p className="text-sm font-medium">{result.installmentLabel}</p>
          <p className="text-sm font-medium">{result.goalLabel}</p>
          <p className="text-sm">{result.summary}</p>
          {result.source === "local" && (
            <p role="status" aria-live="polite" className="text-xs font-medium">
              Resultado calculado localmente, sem IA.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
