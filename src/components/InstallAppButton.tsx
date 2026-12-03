"use client";

import { useEffect, useState } from "react";
import { INSTALL_APP_LABEL, installAppState } from "@/lib/install";

/** Evento `beforeinstallprompt` (Chromium): permite acionar o diálogo nativo. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

/**
 * Botão "Instalar app" do PWA. O aviso automático do Chrome (mini-infobar) é
 * suprimido depois de algumas exibições/dispensas — e, uma vez desinstalado o
 * app, não reaparece —, então capturamos `beforeinstallprompt` e disparamos o
 * diálogo nativo explicitamente. Sem o sinal (ex.: iOS Safari) o botão não
 * renderiza: o caminho continua sendo o menu do navegador (Compartilhar →
 * "Adicionar à Tela de Início"). No servidor não renderiza nada: o botão só
 * aparece após hidratar com o sinal do navegador (sem mismatch no primeiro
 * paint).
 */
export default function InstallAppButton({ className = "" }: { className?: string }) {
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    // Standalone: PWA instalado (Android/desktop) ou "Adicionado à Tela de
    // Início" no iOS (`navigator.standalone`, propriedade não padrão da Apple).
    const iosStandalone =
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;
    setStandalone(
      window.matchMedia("(display-mode: standalone)").matches || iosStandalone,
    );

    function onBeforeInstallPrompt(event: Event) {
      // Impede o aviso automático do navegador e guarda o evento para o clique.
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    }
    function onAppInstalled() {
      setPromptEvent(null);
      setStandalone(true);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const state = installAppState({
    promptAvailable: promptEvent !== null,
    standalone,
  });
  if (state !== "installable") return null;

  async function handleInstall(): Promise<void> {
    if (!promptEvent) return;
    try {
      await promptEvent.prompt();
    } finally {
      // Um disparo por evento: se o usuário fechar o diálogo, o botão some até
      // a próxima visita (novo sinal), evitando clique morto.
      setPromptEvent(null);
    }
  }

  return (
    <button
      type="button"
      onClick={handleInstall}
      className={`rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 ${className}`.trim()}
    >
      {INSTALL_APP_LABEL}
    </button>
  );
}
