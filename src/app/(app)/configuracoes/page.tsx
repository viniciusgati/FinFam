import type { Metadata } from "next";
import ExportDataCard from "@/components/ExportDataCard";
import Card from "@/components/ui/Card";
import SettingsForm from "@/components/SettingsForm";
import ThemeToggle from "@/components/ThemeToggle";
import AccentToggle from "@/components/AccentToggle";
import { cycleLengthDays, cycleWindow } from "@/lib/cycle";
import { defaultSettings, getSettings } from "@/lib/settings";
import { resolveTimeZone } from "@/lib/time";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Configurações — FinFam" };

export default async function ConfiguracoesPage() {
  let settings = defaultSettings();
  let loadError: string | null = null;

  try {
    settings = await getSettings();
  } catch {
    loadError = "Não foi possível carregar a configuração. Tente novamente.";
  }

  const timeZone = resolveTimeZone();
  const cycleWindowDays = cycleLengthDays(
    cycleWindow(new Date(), settings.cycleStartDay, timeZone),
    timeZone,
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">Configurações</h1>
        <p className="text-foreground-muted">
          Defina o dia do mês que marca o início do seu ciclo financeiro e, se
          quiser, uma meta de economia por ciclo.
        </p>
      </header>

      <Card>
        <h2 className="text-lg font-semibold text-foreground">Aparência</h2>
        <p className="mt-1 text-sm text-foreground-muted">
          Escolha se o app segue o tema do sistema, claro ou escuro. A
          preferência fica salva neste dispositivo.
        </p>
        <div className="mt-4">
          <ThemeToggle />
        </div>
        <h3 className="mt-6 text-sm font-medium text-foreground">
          Cor de destaque
        </h3>
        <p className="mt-1 text-sm text-foreground-muted">
          Muda a cor de ações, foco, links e seleção. As cores de situação
          (verde, âmbar, vermelho) continuam as mesmas em todos os temas.
        </p>
        <div className="mt-4">
          <AccentToggle />
        </div>
      </Card>

      <SettingsForm
        initialCycleStartDay={settings.cycleStartDay}
        initialSavingsGoalCents={settings.savingsGoalCents}
        cycleWindowDays={cycleWindowDays}
        loadError={loadError}
      />

      <ExportDataCard />
    </div>
  );
}
