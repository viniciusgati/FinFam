"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { categoryLabel, normalizeCategoryLabel } from "@/lib/categories";
import MaskedInput from "@/components/MaskedInput";
import ItemTable, {
  PencilIcon,
  PowerIcon,
  RowIconButton,
  RowValue,
} from "@/components/ItemTable";
import CategoryDatalist, {
  CATEGORY_DATALIST_ID,
} from "@/components/CategoryDatalist";
import { formatCentsValue, parseAmountToCents } from "@/lib/money";

export interface FixedItem {
  id: string;
  name: string;
  amountCents: number;
  receiveDay?: number | null;
  dueDay?: number | null;
  category?: string | null;
  startMonth?: string | null;
  endMonth?: string | null;
  active: boolean;
}

export interface FixedItemsManagerProps {
  endpoint: string;
  title: string;
  dayField: "receiveDay" | "dueDay";
  dayLabel: string;
  dayVerb: string;
  showCategory: boolean;
  emptyMessage: string;
  ctaLabel: string;
  savedMessage: string;
  deactivatedMessage: string;
  reactivatedMessage: string;
  fallbackErrorMessage: string;
  initialItems: FixedItem[];
  initialError?: string | null;
  categorySuggestions?: string[];
  /** Avisos de término por `id` do item (ex.: `Termina em janeiro de 2027`). */
  endingSoonLabels?: Record<string, string>;
}

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

function sortItems(items: FixedItem[]): FixedItem[] {
  return [...items].sort(
    (a, b) =>
      a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id),
  );
}

function daysOf(item: FixedItem, field: "receiveDay" | "dueDay"): number {
  return (item[field] ?? 1) as number;
}

export default function FixedItemsManager(props: FixedItemsManagerProps) {
  const {
    endpoint,
    title,
    dayField,
    dayLabel,
    dayVerb,
    showCategory,
    emptyMessage,
    ctaLabel,
    savedMessage,
    deactivatedMessage,
    reactivatedMessage,
    fallbackErrorMessage,
    initialItems,
    initialError,
    categorySuggestions = [],
    endingSoonLabels = {},
  } = props;

  const [items, setItems] = useState<FixedItem[]>(initialItems);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("1");
  const [category, setCategory] = useState("");
  const [startMonth, setStartMonth] = useState("");
  const [endMonth, setEndMonth] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const formRef = useRef<HTMLFormElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function showSuccess(message: string) {
    setSuccess(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setSuccess(null), 3000);
  }

  function resetForm() {
    setName("");
    setAmount("");
    setDay("1");
    setCategory("");
    setStartMonth("");
    setEndMonth("");
    setEditingId(null);
    setFieldErrors({});
  }

  function validateForm(): { errors: Record<string, string>; cents: number | null; dayNumber: number } {
    const errors: Record<string, string> = {};

    if (!name.trim()) errors.name = "Informe um nome";

    const cents = parseAmountToCents(amount);
    if (cents === null) errors.amount = "Informe um valor maior que zero";

    const dayNumber = Number(day);
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) {
      errors.day = "Dia deve ser entre 1 e 31";
    }

    if (startMonth && !MONTH_REGEX.test(startMonth)) {
      errors.startMonth = "Mês inválido (use AAAA-MM)";
    }
    if (endMonth && !MONTH_REGEX.test(endMonth)) {
      errors.endMonth = "Mês inválido (use AAAA-MM)";
    }
    if (
      startMonth &&
      endMonth &&
      MONTH_REGEX.test(startMonth) &&
      MONTH_REGEX.test(endMonth) &&
      endMonth < startMonth
    ) {
      errors.endMonth = "Mês final não pode ser anterior ao inicial";
    }

    return { errors, cents, dayNumber };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const { errors, cents, dayNumber } = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setError(null);
    setSaving(true);

    const payload: Record<string, unknown> = {
      name: name.trim(),
      amountCents: cents,
      [dayField]: dayNumber,
      startMonth: startMonth || null,
      endMonth: endMonth || null,
    };
    if (showCategory) payload.category = normalizeCategoryLabel(category);

    const editing = editingId;
    const target = editing ? `${endpoint}/${editing}` : endpoint;
    const method = editing ? "PATCH" : "POST";

    try {
      const response = await fetch(target, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as
        | (FixedItem & { error?: string })
        | { error?: string };

      if (!response.ok) {
        setError(
          "error" in data && data.error ? data.error : fallbackErrorMessage,
        );
        return;
      }

      const saved = data as FixedItem;
      setItems((previous) =>
        editing
          ? previous.map((item) => (item.id === editing ? saved : item))
          : sortItems([...previous, saved]),
      );
      resetForm();
      showSuccess(savedMessage);
    } catch {
      setError(fallbackErrorMessage);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item: FixedItem) {
    setBusyId(item.id);
    setError(null);
    const nextActive = !item.active;

    try {
      const response = await fetch(`${endpoint}/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: nextActive }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? fallbackErrorMessage);
        return;
      }

      setItems((previous) =>
        previous.map((current) =>
          current.id === item.id ? { ...current, active: nextActive } : current,
        ),
      );
      showSuccess(nextActive ? reactivatedMessage : deactivatedMessage);
    } catch {
      setError(fallbackErrorMessage);
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(item: FixedItem, scrollToForm = false) {
    setEditingId(item.id);
    setName(item.name);
    setAmount((item.amountCents / 100).toFixed(2).replace(".", ","));
    setDay(String(daysOf(item, dayField)));
    setCategory(item.category ?? "");
    setStartMonth(item.startMonth ?? "");
    setEndMonth(item.endMonth ?? "");
    setFieldErrors({});
    setError(null);
    // Tocar na linha no celular não pode pular a tela até o formulário: só o
    // botão de lápis (ação explícita) leva até ele.
    if (scrollToForm) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function focusForm() {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    nameInputRef.current?.focus();
  }

  const disabled = saving || busyId !== null;

  return (
    <div className="space-y-8">
      {success && (
        <div
          role="status"
          className="rounded-xl border border-status-ok/30 bg-status-ok/10 px-4 py-3 text-sm font-medium text-status-ok"
        >
          {success}
        </div>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-foreground">{title}</h1>
          {items.length > 0 && (
            <button
              type="button"
              onClick={focusForm}
              className="rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-700"
            >
              {ctaLabel}
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-strong bg-surface-raised px-6 py-10 text-center">
            <p className="text-foreground-muted">{emptyMessage}</p>
            <button
              type="button"
              onClick={focusForm}
              className="mt-4 rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
            >
              {ctaLabel}
            </button>
          </div>
        ) : (
          <ItemTable
            items={items}
            getKey={(item) => item.id}
            primaryHeader="Nome"
            primary={(item) => (
              <>
                <span className={item.active ? undefined : "text-status-warn/80"}>
                  {item.name}
                </span>
                {!item.active && (
                  <span className="ml-2 inline-block rounded-full bg-status-warn/15 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-status-warn">
                    inativa
                  </span>
                )}
              </>
            )}
            mobileSubtitle={(item) => {
              const parts = [`${dayVerb} dia ${daysOf(item, dayField)}`];
              if (showCategory) parts.push(categoryLabel(item.category));
              if (item.startMonth || item.endMonth) {
                parts.push(
                  `${item.startMonth ?? "início"} → ${item.endMonth ?? "sem fim"}`,
                );
              }
              return parts.join(" · ");
            }}
            notes={(item) =>
              endingSoonLabels[item.id] ? (
                <p className="text-xs font-medium text-status-warn">
                  {endingSoonLabels[item.id]}
                </p>
              ) : undefined
            }
            columns={[
              {
                header: "Valor",
                align: "right",
                render: (item) => (
                  <RowValue>{formatCentsValue(item.amountCents)}</RowValue>
                ),
              },
              {
                header: "Dia",
                desktopOnly: true,
                render: (item) => `${dayVerb} dia ${daysOf(item, dayField)}`,
              },
              ...(showCategory
                ? [
                    {
                      header: "Categoria",
                      desktopOnly: true,
                      render: (item: FixedItem) => categoryLabel(item.category),
                    },
                  ]
                : []),
              {
                header: "Vigência",
                desktopOnly: true,
                render: (item) =>
                  item.startMonth || item.endMonth
                    ? `${item.startMonth ?? "início"} → ${item.endMonth ?? "sem fim"}`
                    : "—",
              },
            ]}
            onRowClick={(item) => {
              if (!disabled) startEdit(item);
            }}
            rowState={(item) => {
              if (busyId === item.id) return "busy";
              if (editingId === item.id) return "selected";
              return disabled ? "disabled" : "default";
            }}
            rowTint={(item) => (item.active ? "default" : "amber")}
            rowSignal={(item) => (item.active ? "positive" : "attention")}            actions={(item) => (
              <>
                <RowIconButton
                  label={`Editar item: ${item.name}`}
                  disabled={disabled}
                  onClick={() => startEdit(item, true)}
                >
                  <PencilIcon />
                </RowIconButton>
                <RowIconButton
                  label={
                    item.active
                      ? `Desativar item: ${item.name}`
                      : `Reativar item: ${item.name}`
                  }
                  tone={item.active ? "danger" : "positive"}
                  busy={busyId === item.id}
                  disabled={disabled}
                  onClick={() => toggleActive(item)}
                >
                  <PowerIcon />
                </RowIconButton>
              </>
            )}
          />
        )}
      </section>

      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          {editingId ? "Editar item" : ctaLabel}
        </h2>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-status-danger/30 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
          >
            {error}
          </p>
        )}

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4" noValidate>
          <label className="block space-y-1">
            <span className="text-sm font-medium text-foreground-muted">Nome</span>
            <input
              ref={nameInputRef}
              id="fixed-item-name"
              name="name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={disabled}
              className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                fieldErrors.name ? "border-red-500" : "border-border-strong"
              }`}
            />
            {fieldErrors.name && (
              <span className="text-sm text-status-danger">{fieldErrors.name}</span>
            )}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                Valor (R$)
              </span>
              <input
                id="fixed-item-amount"
                name="amount"
                type="text"
                inputMode="decimal"
                placeholder="1.234,56"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                disabled={disabled}
                className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                  fieldErrors.amount ? "border-red-500" : "border-border-strong"
                }`}
              />
              {fieldErrors.amount && (
                <span className="text-sm text-status-danger">{fieldErrors.amount}</span>
              )}
            </label>

            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                {dayLabel}
              </span>
              <input
                id="fixed-item-day"
                name={dayField}
                type="number"
                min={1}
                max={31}
                value={day}
                onChange={(event) => setDay(event.target.value)}
                disabled={disabled}
                className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                  fieldErrors.day ? "border-red-500" : "border-border-strong"
                }`}
              />
              {fieldErrors.day && (
                <span className="text-sm text-status-danger">{fieldErrors.day}</span>
              )}
            </label>
          </div>

          {showCategory && (
            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                Categoria (opcional)
              </span>
              <input
                id="fixed-item-category"
                name="category"
                type="text"
                value={category}
                list={CATEGORY_DATALIST_ID}
                onChange={(event) => setCategory(event.target.value)}
                disabled={disabled}
                className="w-full rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong"
              />
              <CategoryDatalist suggestions={categorySuggestions} />
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                Início da vigência (opcional)
              </span>
              <MaskedInput
                id="fixed-item-start-month"
                name="startMonth"
                mask="month"
                placeholder="AAAA-MM"
                value={startMonth}
                onChange={setStartMonth}
                disabled={disabled}
                className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                  fieldErrors.startMonth ? "border-red-500" : "border-border-strong"
                }`}
              />
              {fieldErrors.startMonth && (
                <span className="text-sm text-status-danger">
                  {fieldErrors.startMonth}
                </span>
              )}
            </label>

            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                Fim da vigência (opcional)
              </span>
              <MaskedInput
                id="fixed-item-end-month"
                name="endMonth"
                mask="month"
                placeholder="AAAA-MM"
                value={endMonth}
                onChange={setEndMonth}
                disabled={disabled}
                className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                  fieldErrors.endMonth ? "border-red-500" : "border-border-strong"
                }`}
              />
              {fieldErrors.endMonth && (
                <span className="text-sm text-status-danger">{fieldErrors.endMonth}</span>
              )}
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={disabled}
              className="rounded-lg bg-emerald-600 px-5 py-2 font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? "Salvando…" : editingId ? "Salvar alterações" : ctaLabel}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                disabled={disabled}
                className="rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised disabled:opacity-60"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
