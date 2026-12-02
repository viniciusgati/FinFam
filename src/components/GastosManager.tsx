"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/variable-expenses";
import {
  NO_CATEGORY_LABEL,
  categoryLabel,
  collectCategorySuggestions,
  normalizeCategoryLabel,
} from "@/lib/categories";
import {
  MARK_PAID_ERROR_MESSAGE,
  MARK_PAID_NOT_FOUND_MESSAGE,
  MARK_PAID_SUCCESS_MESSAGE,
  openMonthSummaryText,
  setExpensePaid,
  withMarkingOpen,
  type OpenExpensesSummary,
} from "@/lib/open-expenses";
import {
  CLEAR_FILTERS_LABEL,
  NO_CATEGORY_FILTER,
  activeExpenseFilterChips,
  buildExpenseFilterQuery,
  canonicalSearchTerm,
  filteredExpensesEmptyText,
  filteredTotalText,
  filterExpenses,
  hasActiveExpenseFilters,
  monthTotalText,
  removeExpenseFilter,
  sumExpenseAmounts,
  visibleExpensesCountText,
  type ExpenseFilterKey,
  type ExpenseFilters,
} from "@/lib/expense-filters";
import MaskedInput from "@/components/MaskedInput";
import ItemTable, {
  PencilIcon,
  RowIconButton,
  TrashIcon,
} from "@/components/ItemTable";
import TermHelpLink from "@/components/TermHelpLink";
import CategoryDatalist, {
  CATEGORY_DATALIST_ID,
} from "@/components/CategoryDatalist";
import { dateMaskToIso, isoToDateMask } from "@/lib/mask";
import { savedElsewhereMessage } from "@/lib/saved-elsewhere";
import { deleteConfirmMessage } from "@/lib/delete-confirm";

export interface ExpenseDTO {
  id: string;
  description: string;
  amountCents: number;
  date: string;
  category: string | null;
  paymentMethod: PaymentMethod;
  paid: boolean;
  creditCardId: string | null;
  createdAt: string;
}

interface MonthOption {
  value: string;
  label: string;
}

interface GastosManagerProps {
  mes: string;
  today: string;
  currentMes: string;
  monthOptions: MonthOption[];
  initialExpenses: ExpenseDTO[];
  initialFilters?: ExpenseFilters;
  categorySuggestions: string[];
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Dinheiro",
  DEBIT: "Débito",
  PIX: "PIX",
  CREDIT: "Crédito",
};

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "Todos" },
  { value: "open", label: "Em aberto" },
  { value: "paid", label: "Pago" },
];

const SEARCH_DEBOUNCE_MS = 300;

type FieldErrors = Partial<Record<"description" | "amount" | "date", string>>;

interface FormState {
  description: string;
  amount: string;
  date: string;
  category: string;
  paymentMethod: PaymentMethod;
  paid: boolean;
}

type Feedback = { type: "success" | "error"; message: string } | null;

function emptyForm(today: string): FormState {
  return {
    description: "",
    amount: "",
    date: isoToDateMask(today),
    category: "",
    paymentMethod: "PIX",
    paid: true,
  };
}

/** Converte a entrada em reais (ex.: "12,34") para centavos (1234). */
function parseAmountInput(input: string): number | null {
  const trimmed = input.trim().replace(/\s/g, "");
  if (!trimmed) return null;
  const normalized = trimmed.includes(",")
    ? trimmed.replace(/\./g, "").replace(",", ".")
    : trimmed;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

/** Converte centavos (1234) para a entrada em reais ("12,34"). */
function formatAmountInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDate(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function isInMonth(iso: string, mes: string): boolean {
  return iso.slice(0, 7) === mes;
}

function sortExpenses(list: ExpenseDTO[]): ExpenseDTO[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}

function mapFieldErrors(raw: unknown): FieldErrors {
  const fieldErrors = (raw ?? {}) as Record<string, string[] | undefined>;
  const next: FieldErrors = {};
  if (fieldErrors.description) next.description = "Informe uma descrição.";
  if (fieldErrors.amountCents) next.amount = "Informe um valor válido.";
  if (fieldErrors.date) next.date = "Informe uma data válida.";
  return next;
}

export default function GastosManager({
  mes,
  today,
  currentMes,
  monthOptions,
  initialExpenses,
  initialFilters,
  categorySuggestions,
}: GastosManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [expenses, setExpenses] = useState<ExpenseDTO[]>(initialExpenses);
  const [filters, setFilters] = useState<ExpenseFilters>(() => initialFilters ?? {});
  const [searchText, setSearchText] = useState(() =>
    canonicalSearchTerm(initialFilters?.q),
  );
  const formRef = useRef<HTMLFormElement>(null);
  const syncedUrlRef = useRef(false);
  const [form, setForm] = useState<FormState>(() => emptyForm(today));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  useEffect(() => {
    if (feedback?.type !== "success") return;
    const timer = setTimeout(() => setFeedback(null), 4000);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    const term = canonicalSearchTerm(searchText);
    if (term === canonicalSearchTerm(filters.q)) return;
    const timer = setTimeout(() => {
      setFilters((prev) => ({ ...prev, q: term || null }));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchText, filters.q]);

  useEffect(() => {
    if (!syncedUrlRef.current) {
      syncedUrlRef.current = true;
      return;
    }
    const query = buildExpenseFilterQuery(mes, filters);
    window.history.replaceState(null, "", `${window.location.pathname}?${query}`);
  }, [mes, filters]);

  const totalCents = useMemo(
    () => expenses.reduce((sum, expense) => sum + expense.amountCents, 0),
    [expenses],
  );

  const openSummary = useMemo<OpenExpensesSummary>(() => {
    const open = expenses.filter((expense) => !expense.paid);
    return {
      totalCents: open.reduce((sum, expense) => sum + expense.amountCents, 0),
      count: open.length,
    };
  }, [expenses]);

  const visibleExpenses = useMemo(
    () => filterExpenses(withMarkingOpen(expenses, markingId), filters),
    [expenses, filters, markingId],
  );
  const visibleTotalCents = useMemo(
    () => sumExpenseAmounts(visibleExpenses),
    [visibleExpenses],
  );
  const filtersActive = hasActiveExpenseFilters(filters);
  const chips = activeExpenseFilterChips(filters);
  const categoryOptions = useMemo(() => {
    const options = collectCategorySuggestions(
      expenses.map((expense) => expense.category),
    ).map((label) => ({ value: label, label }));

    const hasUncategorized = expenses.some((expense) => expense.category === null);
    if (hasUncategorized) {
      options.push({ value: NO_CATEGORY_FILTER, label: NO_CATEGORY_LABEL });
    }

    const selected = filters.category;
    if (
      typeof selected === "string" &&
      selected !== "" &&
      selected !== NO_CATEGORY_FILTER &&
      !options.some((option) => option.value === selected)
    ) {
      options.push({ value: selected, label: selected });
    }

    return options;
  }, [expenses, filters.category]);
  const monthName =
    monthOptions.find((option) => option.value === mes)?.label ?? mes;

  function handleMonthChange(value: string) {
    if (value === mes) return;
    const pendingFilters: ExpenseFilters = {
      ...filters,
      q: canonicalSearchTerm(searchText) || null,
    };
    const href =
      value === currentMes && !hasActiveExpenseFilters(pendingFilters)
        ? "/gastos"
        : `/gastos?${buildExpenseFilterQuery(value, pendingFilters)}`;
    startTransition(() => {
      router.push(href);
    });
  }

  function handleRemoveFilter(key: ExpenseFilterKey) {
    setFilters((prev) => removeExpenseFilter(prev, key));
    if (key === "q") setSearchText("");
  }

  function handleClearFilters() {
    setFilters({});
    setSearchText("");
  }

  function validate(isoDate: string | null): FieldErrors {
    const next: FieldErrors = {};
    if (!form.description.trim()) next.description = "Informe uma descrição.";
    if (parseAmountInput(form.amount) === null)
      next.amount = "Informe um valor válido (ex.: 12,34).";
    if (isoDate === null) next.date = "Informe uma data válida.";
    return next;
  }

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function resetForm() {
    setForm(emptyForm(today));
    setErrors({});
    setEditingId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const editing = editingId !== null;
    const isoDate = dateMaskToIso(form.date);
    const validation = validate(isoDate);
    setErrors(validation);
    if (isoDate === null || Object.keys(validation).length > 0) {
      setFeedback({
        type: "error",
        message: editing
          ? "Não foi possível salvar as alterações."
          : "Não foi possível salvar. Verifique os campos.",
      });
      return;
    }

    const payload = {
      description: form.description.trim(),
      amountCents: parseAmountInput(form.amount),
      date: isoDate,
      category: normalizeCategoryLabel(form.category),
      paymentMethod: form.paymentMethod,
      paid: form.paid,
    };

    setSubmitting(true);
    try {
      const response = await fetch(
        editing ? `/api/variable-expenses/${editingId}` : "/api/variable-expenses",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (response.status === 400) {
        const body = await response.json().catch(() => null);
        setErrors(mapFieldErrors(body?.fieldErrors));
        setFeedback({
          type: "error",
          message: editing
            ? "Não foi possível salvar as alterações."
            : "Não foi possível salvar. Verifique os campos.",
        });
        return;
      }

      if (response.status === 404) {
        setFeedback({
          type: "error",
          message: "Gasto não encontrado. Atualize a lista.",
        });
        return;
      }

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: editing
            ? "Não foi possível salvar as alterações."
            : "Não foi possível salvar. Verifique os campos.",
        });
        return;
      }

      const saved: ExpenseDTO = await response.json();
      setExpenses((prev) => {
        const withoutSaved = prev.filter((item) => item.id !== saved.id);
        return sortExpenses(
          isInMonth(saved.date, mes) ? [saved, ...withoutSaved] : withoutSaved,
        );
      });
      resetForm();
      setFeedback({
        type: "success",
        message: savedElsewhereMessage({
          baseMessage: editing ? "Alterações salvas" : "Gasto criado",
          savedMonthKey: saved.date.slice(0, 7),
          selectedMonthKey: mes,
        }),
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: editing
          ? "Não foi possível salvar as alterações."
          : "Não foi possível salvar. Verifique os campos.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleEdit(expense: ExpenseDTO, scrollToForm = false) {
    setEditingId(expense.id);
    setErrors({});
    setFeedback(null);
    setForm({
      description: expense.description,
      amount: formatAmountInput(expense.amountCents),
      date: isoToDateMask(expense.date),
      category: expense.category ?? "",
      paymentMethod: expense.paymentMethod,
      paid: expense.paid,
    });
    // Tocar na linha no celular não pode pular a tela até o formulário: só o
    // botão de lápis (ação explícita) leva até ele.
    if (scrollToForm) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleCancelEdit() {
    resetForm();
    setFeedback(null);
  }

  async function handleDelete(expense: ExpenseDTO) {
    if (!window.confirm(deleteConfirmMessage(expense.description))) {
      return;
    }

    setDeletingId(expense.id);
    try {
      const response = await fetch(`/api/variable-expenses/${expense.id}`, {
        method: "DELETE",
      });

      if (response.status === 404) {
        setFeedback({
          type: "error",
          message: "Gasto não encontrado. Atualize a lista.",
        });
        return;
      }

      if (!response.ok) {
        setFeedback({
          type: "error",
          message: "Não foi possível excluir. Tente novamente.",
        });
        return;
      }

      setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
      if (editingId === expense.id) resetForm();
      setFeedback({ type: "success", message: "Gasto excluído" });
    } catch {
      setFeedback({
        type: "error",
        message: "Não foi possível excluir. Tente novamente.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleMarkPaid(expense: ExpenseDTO) {
    if (markingId !== null || expense.paid) return;

    setFeedback(null);
    setMarkingId(expense.id);
    setExpenses((prev) => setExpensePaid(prev, expense.id, true));

    try {
      const response = await fetch(`/api/variable-expenses/${expense.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paid: true }),
      });

      if (response.status === 404) {
        setExpenses((prev) => setExpensePaid(prev, expense.id, false));
        setFeedback({ type: "error", message: MARK_PAID_NOT_FOUND_MESSAGE });
        return;
      }

      if (!response.ok) {
        setExpenses((prev) => setExpensePaid(prev, expense.id, false));
        setFeedback({ type: "error", message: MARK_PAID_ERROR_MESSAGE });
        return;
      }

      setFeedback({ type: "success", message: MARK_PAID_SUCCESS_MESSAGE });
    } catch {
      setExpenses((prev) => setExpensePaid(prev, expense.id, false));
      setFeedback({ type: "error", message: MARK_PAID_ERROR_MESSAGE });
    } finally {
      setMarkingId(null);
    }
  }

  const editing = editingId !== null;

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">Gastos avulsos</h1>
        <p className="text-foreground-muted">
          Lance um gasto em poucos segundos e veja o total do mês.
        </p>
      </header>

      <p className="rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm font-medium text-foreground">
        {openMonthSummaryText(openSummary)}
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted">
          Mês
          <select
            id="gastos-month"
            name="month"
            value={mes}
            onChange={(event) => handleMonthChange(event.target.value)}
            disabled={isPending}
            aria-busy={isPending}
            className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {monthOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <span
          role="status"
          aria-live="polite"
          aria-busy={isPending}
          className="pb-2 text-sm text-foreground-muted"
        >
          {isPending ? "Carregando…" : ""}
        </span>
      </div>

      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted sm:col-span-2">
          Buscar por descrição
          <input
            id="gastos-filter-search"
            name="search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Ex.: mercado"
            className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted">
          Categoria
          <select
            id="gastos-filter-category"
            name="category"
            value={filters.category ?? ""}
            onChange={(event) =>
              setFilters((prev) => ({
                ...prev,
                category: event.target.value || null,
              }))
            }
            className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            <option value="">Todas</option>
            {categoryOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted">
          Forma de pagamento
          <select
            id="gastos-filter-payment"
            name="payment"
            value={filters.payment ?? ""}
            onChange={(event) =>
              setFilters((prev) => ({
                ...prev,
                payment: event.target.value || null,
              }))
            }
            className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            <option value="">Todas</option>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_LABELS[method]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted">
          Status
          <select
            id="gastos-filter-status"
            name="status"
            value={filters.status ?? ""}
            onChange={(event) =>
              setFilters((prev) => ({
                ...prev,
                status: event.target.value || null,
              }))
            }
            className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => handleRemoveFilter(chip.key)}
              aria-label={`Remover filtro ${chip.label}`}
              className="flex items-center gap-1 rounded-full border border-border-strong bg-surface-raised px-3 py-1 text-sm font-medium text-foreground transition hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              {chip.label}
              <span aria-hidden="true">×</span>
            </button>
          ))}
          <button
            type="button"
            onClick={handleClearFilters}
            className="rounded-lg border border-border-strong px-3 py-1 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            {CLEAR_FILTERS_LABEL}
          </button>
        </div>
      ) : null}

      <p role="status" aria-live="polite" className="sr-only">
        {visibleExpensesCountText(visibleExpenses.length, expenses.length)}
      </p>

      <div aria-live="assertive" role="alert" className="min-h-5">
        {feedback?.type === "error" ? (
          <p className="rounded-lg bg-red-950 px-3 py-2 text-sm font-medium text-red-200">
            {feedback.message}
          </p>
        ) : null}
      </div>
      <div aria-live="polite" role="status" className="min-h-5">
        {feedback?.type === "success" ? (
          <p className="rounded-lg bg-emerald-950 px-3 py-2 text-sm font-medium text-emerald-200">
            {feedback.message}
          </p>
        ) : null}
      </div>

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-2xl border border-border bg-surface p-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted sm:col-span-2">
            Descrição
            <input
              id="gasto-description"
              name="description"
              type="text"
              value={form.description}
              onChange={(event) => updateField("description", event.target.value)}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? "erro-description" : undefined}
              className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              placeholder="Ex.: Mercado do mês"
            />
            {errors.description ? (
              <span id="erro-description" className="text-xs font-normal text-red-400">
                {errors.description}
              </span>
            ) : null}
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted">
            Valor (R$)
            <input
              id="gasto-amount"
              name="amount"
              type="text"
              inputMode="decimal"
              value={form.amount}
              onChange={(event) => updateField("amount", event.target.value)}
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? "erro-amount" : undefined}
              className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              placeholder="12,34"
            />
            {errors.amount ? (
              <span id="erro-amount" className="text-xs font-normal text-red-400">
                {errors.amount}
              </span>
            ) : null}
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted">
            Data
            <MaskedInput
              id="gasto-date"
              name="date"
              mask="date"
              value={form.date}
              onChange={(value) => updateField("date", value)}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? "erro-date" : undefined}
              className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            />
            {errors.date ? (
              <span id="erro-date" className="text-xs font-normal text-red-400">
                {errors.date}
              </span>
            ) : null}
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted">
            Categoria (opcional)
            <input
              id="gasto-category"
              name="category"
              type="text"
              value={form.category}
              list={CATEGORY_DATALIST_ID}
              onChange={(event) => updateField("category", event.target.value)}
              className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              placeholder="Ex.: Alimentação"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium text-foreground-muted">
            Forma de pagamento
            <select
              id="gasto-payment"
              name="paymentMethod"
              value={form.paymentMethod}
              onChange={(event) =>
                updateField("paymentMethod", event.target.value as PaymentMethod)
              }
              className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_LABELS[method]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-sm font-medium text-foreground-muted">
            <input
              id="gasto-paid"
              name="paid"
              type="checkbox"
              checked={form.paid}
              onChange={(event) => updateField("paid", event.target.checked)}
              className="h-4 w-4 rounded border-border-strong text-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            />
            Pago
          </label>
        </div>

        <CategoryDatalist suggestions={categorySuggestions} />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {submitting ? "Salvando..." : "Salvar"}
          </button>
          {editing ? (
            <button
              type="button"
              onClick={handleCancelEdit}
              disabled={submitting}
              className="rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              Cancelar
            </button>
          ) : null}
          {editing ? (
            <span className="text-sm text-subtle">Editando um gasto…</span>
          ) : null}
        </div>
      </form>

      <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold text-foreground">
              Gastos do mês
            </h2>
            <TermHelpLink termId="em-aberto" />
          </div>
          <div className="flex flex-col items-end gap-1 text-sm text-foreground-muted">
            <p className="font-semibold tabular-nums text-foreground">
              {monthTotalText(totalCents)}
            </p>
            {filtersActive ? (
              <p className="font-semibold tabular-nums text-emerald-300">
                {filteredTotalText(
                  visibleTotalCents,
                  visibleExpenses.length,
                  expenses.length,
                )}
              </p>
            ) : null}
          </div>
        </div>

        {visibleExpenses.length === 0 ? (
          filtersActive ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border-strong bg-surface-raised px-4 py-6 text-foreground-muted">
              <p>{filteredExpensesEmptyText(monthName)}</p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="font-medium text-emerald-400 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              >
                {CLEAR_FILTERS_LABEL}
              </button>
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-border-strong bg-surface-raised px-4 py-6 text-center text-foreground-muted">
              {`Nenhum gasto em ${monthName}. Lance o primeiro.`}
            </p>
          )
        ) : (
          <ItemTable
            items={visibleExpenses}
            getKey={(expense) => expense.id}
            primaryHeader="Descrição"
            primary={(expense) => expense.description}
            notes={(expense) =>
              expense.paymentMethod === "CREDIT" ? (
                <span className="inline-block rounded-full bg-amber-950 px-2 py-0.5 text-xs font-medium text-amber-200">
                  Cartão — não conta no orçamento
                </span>
              ) : undefined
            }
            mobileSubtitle={(expense) =>
              `${formatDate(expense.date)} · ${
                PAYMENT_LABELS[expense.paymentMethod]
              } · ${categoryLabel(expense.category)} · ${
                expense.paid ? "Pago" : "Em aberto"
              }`
            }
            columns={[
              {
                header: "Data",
                desktopOnly: true,
                render: (expense) => formatDate(expense.date),
              },
              {
                header: "Pagamento",
                desktopOnly: true,
                render: (expense) => PAYMENT_LABELS[expense.paymentMethod],
              },
              {
                header: "Categoria",
                desktopOnly: true,
                render: (expense) => categoryLabel(expense.category),
              },
              {
                header: "Status",
                desktopOnly: true,
                render: (expense) =>
                  expense.paid ? (
                    <span className="text-emerald-300">Pago</span>
                  ) : (
                    <span className="text-amber-300">Em aberto</span>
                  ),
              },
              {
                header: "Valor",
                align: "right",
                render: (expense) => (
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatBRL(expense.amountCents)}
                  </span>
                ),
              },
            ]}
            onRowClick={(expense) => {
              if (submitting || deletingId !== null || markingId !== null) {
                return;
              }
              handleEdit(expense);
            }}
            rowState={(expense) => {
              if (deletingId === expense.id || markingId === expense.id) {
                return "busy";
              }
              if (editingId === expense.id) return "selected";
              if (submitting) return "disabled";
              return "default";
            }}
            actions={(expense) => {
              const deleting = deletingId === expense.id;
              const marking = markingId === expense.id;
              const busy = deleting || marking;
              return (
                <>
                  {!expense.paid || marking ? (
                    <button
                      type="button"
                      onClick={() => handleMarkPaid(expense)}
                      disabled={busy || submitting || markingId !== null}
                      aria-busy={marking}
                      className="rounded-lg border border-emerald-700 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-950 disabled:opacity-60"
                    >
                      {marking ? "Marcando..." : "Marcar como pago"}
                    </button>
                  ) : null}
                  <RowIconButton
                    label={`Editar gasto: ${expense.description}`}
                    disabled={busy || submitting}
                    onClick={() => handleEdit(expense, true)}
                  >
                    <PencilIcon />
                  </RowIconButton>
                  <RowIconButton
                    label={`Excluir gasto: ${expense.description}`}
                    tone="danger"
                    busy={deleting}
                    disabled={busy || submitting}
                    onClick={() => handleDelete(expense)}
                  >
                    <TrashIcon />
                  </RowIconButton>
                </>
              );
            }}
          />
        )}
      </div>
    </section>
  );
}
