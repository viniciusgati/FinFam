/**
 * Estado da experiência de instalação do PWA — função pura, sem APIs de
 * navegador (as que decidem na prática são `beforeinstallprompt` e
 * `matchMedia("(display-mode: standalone)")`, lidas pelo componente).
 */

/** O que o botão "Instalar app" faz em cada situação. */
export type InstallAppState = "hidden" | "installable" | "installed";

/** Rótulo do botão de instalar. */
export const INSTALL_APP_LABEL = "Instalar app";

/**
 * Regras:
 * - `installed`: o app já roda instalado/standalone → não há nada a instalar;
 * - `installable`: o navegador sinalizou instalabilidade → mostrar o botão,
 *   que aciona o diálogo nativo de instalação;
 * - `hidden`: sem sinal (ex.: iOS Safari, que não dispara
 *   `beforeinstallprompt`) → não renderizar; o caminho é o menu do navegador.
 *
 * O botão importa porque o aviso automático do Chrome é suprimido após algumas
 * exibições/dispensas — e, uma vez desinstalado o app, ele não reaparece,
 * deixando o usuário sem caminho óbvio para reinstalar.
 */
export function installAppState(input: {
  promptAvailable: boolean;
  standalone: boolean;
}): InstallAppState {
  if (input.standalone) return "installed";
  return input.promptAvailable ? "installable" : "hidden";
}
