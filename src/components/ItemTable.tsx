"use client";

import type { ReactNode, SVGProps } from "react";

/**
 * Tabela compacta de itens (padrão das telas de listagem): descrição/nome
 * trunca na primeira coluna, colunas de apoio escondidas no mobile (onde o
 * conteúdo vira subtítulo da linha) e ações na última coluna.
 *
 * A linha inteira pode ser clicável (`onRowClick`, ex.: abrir edição), com
 * destaque no hover do mouse e no toque do dedo (`active`). Cliques dentro da
 * coluna de ações nunca disparam o clique da linha.
 *
 * `rowState` dá o estado visual da linha: "busy" (operação da própria linha em
 * andamento — semáforo pulsante), "disabled" (tela congelada durante um
 * salvamento — linha esmaecida, sem clique), "selected" (linha em edição) ou
 * "default".
 */

export type ItemTableRowState = "default" | "busy" | "disabled" | "selected";

export interface ItemTableColumn<T> {
  /** Rótulo do cabeçalho (visível só no desktop, junto das colunas de apoio). */
  header: string;
  /** Conteúdo da célula. */
  render: (item: T) => ReactNode;
  /** Alinhamento do cabeçalho e da célula. */
  align?: "left" | "right";
  /** Esconde a coluna abaixo de `sm` (o mobile a coloca no subtítulo). */
  desktopOnly?: boolean;
}

export interface ItemTableProps<T> {  items: T[];
  getKey: (item: T) => string;
  /** Rótulo do cabeçalho da primeira coluna ("Descrição", "Nome"...). */
  primaryHeader: string;
  /** Nome/descrição da linha — trunca em uma linha só. */
  primary: (item: T) => ReactNode;
  /** Subtítulo da linha em telas pequenas (reúne o que virou coluna desktop). */
  mobileSubtitle?: (item: T) => ReactNode | null | undefined;
  /** Observação persistente sob o nome em qualquer tela (ex.: aviso de término). */
  notes?: (item: T) => ReactNode | null | undefined;
  columns: Array<ItemTableColumn<T>>;
  /** Clique na linha (ex.: abrir edição). */
  onRowClick?: (item: T) => void;
  /** Botões de ação da linha (nunca disparam `onRowClick`). */
  actions?: (item: T) => ReactNode;
  /** Estado visual da linha (ocupada/desabilitada/em edição). */
  rowState?: (item: T) => ItemTableRowState;
  /**
   * Tinta persistente da linha: "amber" marca itens inativos com um fundo
   * amarelado, visível de longe (badge "inativa" continua na descrição).
   */
  rowTint?: (item: T) => "default" | "amber";
  /**
   * Semáforo de estado da linha, sempre visível: "positive" (verde — ativo,
   * pago) ou "attention" (âmbar — inativo, em aberto). O ponto pulsa enquanto
   * a linha está busy; sem sinal, só o pulso de busy aparece.
   */
  rowSignal?: (item: T) => "positive" | "attention" | null | undefined;
}

const ALIGN_CLASS: Record<"left" | "right", string> = {
  left: "text-left",
  right: "text-right",
};

const ROW_STATE_CLASS: Record<ItemTableRowState, string> = {
  default: "",
  busy: "opacity-60",
  disabled: "opacity-40",
  selected: "bg-status-ok/10",
};

const ROW_TINT_CLASS = {
  default: "",
  amber: "bg-status-warn/10",
} as const;

function columnClass<T>(column: ItemTableColumn<T>): string {
  return [
    "px-3 py-2 font-medium sm:px-4",
    column.desktopOnly ? "hidden sm:table-cell" : "",
    ALIGN_CLASS[column.align ?? "left"],
  ]
    .filter(Boolean)
    .join(" ");
}

export default function ItemTable<T>({
  items,
  getKey,
  primaryHeader,
  primary,
  mobileSubtitle,
  notes,
  columns,
  onRowClick,
  actions,
  rowState,
  rowTint,
  rowSignal,
}: ItemTableProps<T>) {
  const clickable = onRowClick !== undefined;

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse bg-surface text-[15px] sm:text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-raised/60 text-left text-xs font-medium uppercase tracking-wider text-subtle">
            <th scope="col" className="px-3 py-2 font-medium sm:px-4">
              {primaryHeader}
            </th>
            {columns.map((column, index) => (
              <th
                key={`${column.header}-${index}`}
                scope="col"
                className={columnClass(column)}
              >
                {column.header}
              </th>
            ))}
            {actions ? (
              <th scope="col" className="px-3 py-2 text-right font-medium">
                <span className="sr-only">Ações</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const state = rowState?.(item) ?? "default";
            const interactive = clickable && state !== "disabled";
            const signal = rowSignal?.(item);
            return (
              <tr
                key={getKey(item)}
                onClick={interactive ? () => onRowClick(item) : undefined}
                aria-busy={state === "busy" ? true : undefined}
                className={[
                  "border-b border-border transition-colors last:border-b-0",
                  interactive ? "hover:bg-surface-raised" : "",
                  interactive ? "cursor-pointer active:bg-surface-strong" : "",
                  ROW_STATE_CLASS[state],
                  ROW_TINT_CLASS[rowTint?.(item) ?? "default"],
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <td className="max-w-0 px-3 py-2.5 sm:px-4">
                  <div className="flex items-center gap-2">
                    {signal ? (
                      <span
                        aria-hidden="true"
                        className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                          signal === "attention"
                            ? "bg-amber-400"
                            : "bg-emerald-400"
                        }${state === "busy" ? " animate-pulse" : ""}`}
                      />
                    ) : state === "busy" ? (
                      <span
                        aria-hidden="true"
                        className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1 text-base font-medium leading-snug text-foreground line-clamp-2 sm:truncate sm:text-sm sm:leading-normal">
                      {primary(item)}
                    </div>
                  </div>
                  {mobileSubtitle?.(item) ? (
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-subtle sm:hidden">
                      {mobileSubtitle(item)}
                    </p>
                  ) : null}
                  {notes?.(item) ? (
                    <div className="mt-0.5">{notes(item)}</div>
                  ) : null}
                </td>
                {columns.map((column, index) => (
                  <td
                    key={`${column.header}-${index}`}
                    className={[
                      "px-3 py-2.5 sm:px-4",
                      column.desktopOnly ? "hidden sm:table-cell" : "",
                      ALIGN_CLASS[column.align ?? "left"],
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {column.render(item)}
                  </td>
                ))}
                {actions ? (
                  <td
                    className="px-2 py-2 sm:px-3"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className="flex justify-end gap-1">{actions(item)}</div>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Botão de ícone das linhas: quadrado compacto com `aria-label` obrigatório
 * (os ícones são decorativos) e tons de hover por intenção.
 */
export function RowIconButton({
  label,
  tone = "neutral",
  busy = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  tone?: "neutral" | "danger" | "positive";
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
  /** Ícone da ação (`children` opcional só para caber no `createElement` dos testes). */
  children?: ReactNode;
}) {
  const toneClass =
    tone === "danger"
      ? "hover:bg-status-danger/10 hover:text-status-danger"
      : tone === "positive"
        ? "hover:bg-status-ok/10 hover:text-status-ok"
        : "hover:bg-surface-strong hover:text-foreground";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-busy={busy || undefined}
      title={label}
      className={`rounded-lg p-1.5 text-foreground-muted transition disabled:opacity-60 sm:p-2 ${toneClass}`}
    >
      {children}
    </button>
  );
}

/**
 * Célula de valor das tabelas: compacta (sem símbolo de moeda no conteúdo),
 * fonte menor que a descrição, tabular e alinhada pela coluna. O tom positivo
 * marca valores que somam (entradas).
 */
export function RowValue({
  children,
  tone = "default",
}: {
  children?: ReactNode;
  tone?: "default" | "positive";
}) {
  return (
    <span
      className={`font-semibold tabular-nums text-[13px] sm:text-sm ${
        tone === "positive" ? "text-status-ok" : "text-foreground"
      }`}
    >
      {children}
    </span>
  );
}

/**
 * Ícones das ações de linha, no padrão SVG inline do projeto (24×24, traço 2,
 * pontas arredondadas — ver `NavIcons.tsx`); redimensionados para 16px.
 */
function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {props.children}
    </svg>
  );
}

export function PencilIcon() {
  return (
    <Icon>
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </Icon>
  );
}

export function TrashIcon() {
  return (
    <Icon>
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </Icon>
  );
}

export function PowerIcon() {
  return (
    <Icon>
      <path d="M12 2v10" />
      <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
    </Icon>
  );
}
