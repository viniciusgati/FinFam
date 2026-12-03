/**
 * Classes compartilhadas dos campos de formulário (padrão de todos os CRUDs e
 * formulários rápidos). Centralizadas para o controle ficar idêntico em todo
 * o app:
 *
 * - `text-base` (16px): o iOS Safari aplica zoom automático ao focar campos
 *   com fonte menor que 16px — no PWA da família isso "pula" a tela a cada
 *   toque. Com 16px o foco fica estável.
 * - `py-2.5`: alvo de toque de ~44px de altura no celular (uso com dedos).
 * - Foco por anel (`focus-visible:ring`) no tom esmeralda padrão do app.
 * - `disabled:opacity-60` já embutido: estados de salvamento ficam uniformes.
 */
export const fieldClass =
  "w-full rounded-lg border border-border-strong bg-surface-raised px-3 py-2.5 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

/** Mensagem de erro de campo (mesma tipografia em todas as telas). */
export const fieldErrorClass = "text-sm font-medium text-status-danger";
