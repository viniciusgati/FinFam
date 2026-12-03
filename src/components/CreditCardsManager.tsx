"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import InvoiceImportPanel from "@/components/InvoiceImportPanel";
import ItemTable, {
  PencilIcon,
  RowIconButton,
  RowValue,
  TrashIcon,
} from "@/components/ItemTable";
import {
  availableCardLimitCents,
  invoiceForCard,
  type CardPurchaseRecord,
  type InvoiceMonth,
} from "@/lib/invoices";
import {
  CARD_OBSERVACAO_ERROR,
  invoiceTotalsByCard,
} from "@/lib/card-adjustment";
import {
  buildFutureCommitments,
  futureCommitmentsForCard,
} from "@/lib/future-commitments";
import { categoryLabel, normalizeCategoryLabel } from "@/lib/categories";
import { formatCents, formatCentsValue, parseAmountToCents } from "@/lib/money";
import { familyMidnight } from "@/lib/time";
import MaskedInput from "@/components/MaskedInput";
import TermHelpLink from "@/components/TermHelpLink";
import CategoryDatalist, {
  CATEGORY_DATALIST_ID,
} from "@/components/CategoryDatalist";
import { dateMaskToIso, isoToDateMask } from "@/lib/mask";
import {
  isTextInputTarget,
  resolveCardsShortcut,
} from "@/lib/cards-shortcut";

export interface CreditCardData {
  id: string;
  name: string;
  limitCents: number | null;
  closingDay: number;
  dueDay: number;
  active: boolean;
}

export interface CardPurchaseData {
  id: string;
  cardId: string;
  description: string;
  amountCents: number;
  purchaseDate: string | Date;
  category: string | null;
  installmentNumber: number;
  installmentsTotal: number;
  card?: {
    id: string;
    name: string;
    closingDay: number;
    dueDay: number;
  } | null;
}

export interface CreditCardsManagerProps {
  initialCards: CreditCardData[];
  initialPurchases: CardPurchaseData[];
  referenceMonthKey: string;
  initialError?: string | null;
  categorySuggestions?: string[];
}

/**
 * Blocos de formulário que podem ser abertos um de cada vez. Manter a tela
 * enxuta: nada de formulário permanente — cada bloco abre sob demanda, com o
 * cartão em exibição já pré-selecionado.
 */
type OpenFormName = "card" | "purchase" | "adjustment" | "import";

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function sortCards(cards: CreditCardData[]): CreditCardData[] {
  return [...cards].sort(
    (a, b) =>
      a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id),
  );
}

function sortPurchases(purchases: CardPurchaseData[]): CardPurchaseData[] {
  return [...purchases].sort((a, b) => {
    const left = new Date(a.purchaseDate).getTime();
    const right = new Date(b.purchaseDate).getTime();
    return left - right || a.id.localeCompare(b.id);
  });
}

function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = total - nextYear * 12;
  return `${nextYear}-${String(nextMonth + 1).padStart(2, "0")}`;
}

function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  return `${MONTH_NAMES[month - 1]}/${year}`;
}

function toDateInput(value: string | Date): string {
  const date = new Date(value);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** "2026-11-08" (ou Date) → "08/11/2026" para a coluna Data da tabela. */
function formatDateBr(value: string | Date): string {
  return toDateInput(value)
    .split("-")
    .reverse()
    .join("/");
}

function toggleButtonClass(active: boolean): string {
  return active
    ? "rounded-lg border border-status-ok/40 bg-status-ok/10 px-4 py-2 text-sm font-medium text-status-ok transition hover:bg-status-ok/20"
    : "rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised";
}

export default function CreditCardsManager(props: CreditCardsManagerProps) {
  const { initialCards, initialPurchases, referenceMonthKey, initialError } =
    props;
  const { categorySuggestions = [] } = props;

  const [cards, setCards] = useState<CreditCardData[]>(() =>
    sortCards(initialCards),
  );
  const [purchases, setPurchases] = useState<CardPurchaseData[]>(() =>
    sortPurchases(initialPurchases),
  );
  const [referenceMonth, setReferenceMonth] = useState(referenceMonthKey);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(
    initialError ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  /** Cartão escolhido nos chips; `""` cai no primeiro cartão (fallback). */
  const [selectedCardId, setSelectedCardId] = useState("");
  const [openForm, setOpenForm] = useState<OpenFormName | null>(null);

  const [cardName, setCardName] = useState("");
  const [cardLimit, setCardLimit] = useState("");
  const [closingDay, setClosingDay] = useState("1");
  const [dueDay, setDueDay] = useState("1");
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [cardError, setCardError] = useState<string | null>(null);
  const [savingCard, setSavingCard] = useState(false);

  const [purchaseCardId, setPurchaseCardId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [category, setCategory] = useState("");
  const [installmentNumber, setInstallmentNumber] = useState("1");
  const [installmentsTotal, setInstallmentsTotal] = useState("1");
  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(
    null,
  );
  const [purchaseErrors, setPurchaseErrors] = useState<Record<string, string>>(
    {},
  );
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [savingPurchase, setSavingPurchase] = useState(false);

  const [adjustmentTarget, setAdjustmentTarget] = useState("");
  const [adjustmentObservacao, setAdjustmentObservacao] = useState("");
  const [adjustmentObservacaoError, setAdjustmentObservacaoError] = useState<
    string | null
  >(null);
  const [savingAdjustment, setSavingAdjustment] = useState(false);
  const [adjustmentFieldError, setAdjustmentFieldError] = useState<string | null>(
    null,
  );
  const [adjustmentError, setAdjustmentError] = useState<string | null>(null);
  const [adjustmentMessage, setAdjustmentMessage] = useState<{
    type: "success" | "info";
    text: string;
  } | null>(null);

  const cardFormRef = useRef<HTMLFormElement>(null);
  const cardNameInputRef = useRef<HTMLInputElement>(null);
  const purchaseFormRef = useRef<HTMLFormElement>(null);
  const purchaseDescInputRef = useRef<HTMLInputElement>(null);
  const adjustmentInputRef = useRef<HTMLInputElement>(null);
  /** Como o bloco foi aberto: botão explícito rola até o form; toque na linha não. */
  const formIntentRef = useRef<"explicit" | "row">("explicit");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // `router.refresh()` (ex.: após importar fatura em `InvoiceImportPanel`)
  // re-renderiza a página e traz cartões/compras novos como propriedade; sem
  // este sync o estado local ficaria defasado até um reload manual.
  useEffect(() => {
    setCards(sortCards(initialCards));
    setPurchases(sortPurchases(initialPurchases));
  }, [initialCards, initialPurchases]);

  // Abrir um bloco de formulário rola até ele e foca o primeiro campo — mas
  // só quando a abertura é explícita (botão). Tocar na linha da tabela
  // preenche o formulário sem pular a tela (péssimo no celular); a linha fica
  // destacada como "em edição".
  useEffect(() => {
    const explicit = formIntentRef.current === "explicit";
    formIntentRef.current = "explicit";
    if (openForm === "card") {
      if (explicit) {
        cardFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        cardNameInputRef.current?.focus();
      }
    } else if (openForm === "purchase") {
      if (explicit) {
        purchaseFormRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
        purchaseDescInputRef.current?.focus();
      }
    } else if (openForm === "adjustment") {
      adjustmentInputRef.current?.focus();
    }
  }, [openForm]);

  const cardsById = useMemo(
    () => new Map(cards.map((card) => [card.id, card])),
    [cards],
  );

  /** Ativos primeiro (por nome), depois inativos com selo. */
  const orderedCards = useMemo(
    () => [...cards.filter((card) => card.active), ...cards.filter((card) => !card.active)],
    [cards],
  );

  /** Cartão em exibição: o clicado ou, sem escolha, o primeiro (ativos primeiro). */
  const selectedCard = useMemo(
    () => cardsById.get(selectedCardId) ?? orderedCards[0] ?? null,
    [cardsById, orderedCards, selectedCardId],
  );

  const records = useMemo<CardPurchaseRecord[]>(() => {
    const list: CardPurchaseRecord[] = [];
    for (const purchase of purchases) {
      const card = purchase.card ?? cardsById.get(purchase.cardId);
      if (!card) continue;
      list.push({
        id: purchase.id,
        description: purchase.description,
        category: purchase.category,
        amountCents: purchase.amountCents,
        // Data de negócio no fuso da família: o JSON chega como instante e
        // `new Date(...).getDate()` leria no fuso do navegador — uma compra
        // gravada à meia-noite UTC virava dia 1 no browser (BRT) e a regra de
        // fechamento a jogava na fatura anterior. O dia vem da própria string
        // ISO/`YYYY-MM-DD`, igual à leitura do servidor.
        purchaseDate:
          familyMidnight(purchase.purchaseDate) ??
          new Date(purchase.purchaseDate),
        installmentsTotal: purchase.installmentsTotal,
        card: {
          id: card.id,
          name: card.name,
          closingDay: card.closingDay,
          dueDay: card.dueDay,
        },
      });
    }
    return list;
  }, [purchases, cardsById]);

  /** Total da fatura do mês por cartão — alimenta os chips e o limite. */
  const invoiceTotals = useMemo(
    () => invoiceTotalsByCard(records, referenceMonth),
    [records, referenceMonth],
  );

  const monthTotalCents = useMemo(
    () =>
      Object.values(invoiceTotals).reduce(
        (total, cents) => total + cents,
        0,
      ),
    [invoiceTotals],
  );

  /** Extrato da fatura do cartão em exibição (por cartão, por competência). */
  const selectedInvoice = useMemo<InvoiceMonth>(
    () =>
      selectedCard
        ? invoiceForCard(records, selectedCard.id, referenceMonth)
        : { monthKey: referenceMonth, lines: [], totalCents: 0 },
    [records, selectedCard, referenceMonth],
  );

  /** Projeção das parcelas nos 3 meses seguintes, para a linha do cartão. */
  const futureCommitments = useMemo(
    () => buildFutureCommitments(records, referenceMonth),
    [records, referenceMonth],
  );

  const selectedFuture = useMemo(
    () =>
      selectedCard
        ? futureCommitmentsForCard(futureCommitments, selectedCard.id)
        : [],
    [futureCommitments, selectedCard],
  );

  /** Compras do cartão em exibição, da mais recente para a mais antiga. */
  const cardPurchases = useMemo(() => {
    if (!selectedCard) return [];
    return purchases
      .filter((purchase) => purchase.cardId === selectedCard.id)
      .sort((a, b) => {
        const left = new Date(a.purchaseDate).getTime();
        const right = new Date(b.purchaseDate).getTime();
        return right - left || b.id.localeCompare(a.id);
      });
  }, [purchases, selectedCard]);

  const referenceLabel = monthLabel(referenceMonth);

  const currentTotalCents = selectedCard
    ? (invoiceTotals[selectedCard.id] ?? 0)
    : 0;

  /**
   * Linha de limite do cartão: mostra o limite cadastrado e o disponível na
   * competência exibida (limite − parcelas do mês). Cartão sem limite continua
   * "Sem limite" (não há o que descontar).
   */
  function cardLimitLabel(card: CreditCardData): string {
    const invoiceCents = invoiceTotals[card.id] ?? 0;
    const available = availableCardLimitCents(card.limitCents, invoiceCents);
    if (available === null || card.limitCents === null) return " · Sem limite";
    return ` · Limite ${formatCents(card.limitCents)} · Limite disponível ${formatCents(available)}`;
  }

  function showSuccess(message: string) {
    setSuccess(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setSuccess(null), 3000);
  }

  function resetCardForm() {
    setCardName("");
    setCardLimit("");
    setClosingDay("1");
    setDueDay("1");
    setEditingCardId(null);
    setCardErrors({});
    setCardError(null);
  }

  function resetPurchaseForm() {
    setPurchaseCardId("");
    setDescription("");
    setAmount("");
    setPurchaseDate("");
    setCategory("");
    setInstallmentNumber("1");
    setInstallmentsTotal("1");
    setEditingPurchaseId(null);
    setPurchaseErrors({});
    setPurchaseError(null);
  }

  function resetAdjustmentForm() {
    setAdjustmentTarget("");
    setAdjustmentFieldError(null);
    setAdjustmentError(null);
    setAdjustmentMessage(null);
  }

  function resetFormState(name: OpenFormName) {
    if (name === "card") resetCardForm();
    else if (name === "purchase") resetPurchaseForm();
    else if (name === "adjustment") resetAdjustmentForm();
    // "import": o painel gerencia o próprio estado (remontado por `key`).
  }

  function closeForm(name: OpenFormName) {
    resetFormState(name);
    setOpenForm(null);
  }

  function toggleForm(name: OpenFormName) {
    if (openForm === name) {
      closeForm(name);
      return;
    }
    if (openForm) resetFormState(openForm);
    setOpenForm(name);
  }

  /**
   * Trocar o cartão em exibição fecha o formulário aberto: o contexto muda e
   * um rascunho apontando para outro cartão viria confuso.
   */
  function selectCard(cardId: string) {
    if (cardId === selectedCardId) return;
    if (openForm) closeForm(openForm);
    setSelectedCardId(cardId);
  }

  function openNewCardForm() {
    if (openForm && openForm !== "card") resetFormState(openForm);
    resetCardForm();
    setOpenForm("card");
  }

  function openNewPurchaseForm() {
    if (openForm && openForm !== "purchase") resetFormState(openForm);
    resetPurchaseForm();
    if (selectedCard) setPurchaseCardId(selectedCard.id);
    setOpenForm("purchase");
  }

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      const [cardsResponse, purchasesResponse] = await Promise.all([
        fetch("/api/credit-cards"),
        fetch("/api/card-purchases"),
      ]);
      if (!cardsResponse.ok || !purchasesResponse.ok) {
        throw new Error("Falha ao carregar");
      }
      const [cardsData, purchasesData] = (await Promise.all([
        cardsResponse.json(),
        purchasesResponse.json(),
      ])) as [CreditCardData[], CardPurchaseData[]];
      setCards(sortCards(cardsData));
      setPurchases(sortPurchases(purchasesData));
      setLoadError(null);
    } catch {
      setLoadError("Não foi possível carregar cartões e compras. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  function validateCardForm(): { errors: Record<string, string>; limit: number | null } {
    const errors: Record<string, string> = {};

    if (!cardName.trim()) errors.name = "Informe um nome";

    let limit: number | null = null;
    if (cardLimit.trim()) {
      limit = parseAmountToCents(cardLimit);
      if (limit === null) errors.limit = "Informe um valor maior que zero";
    }

    const closing = Number(closingDay);
    if (!Number.isInteger(closing) || closing < 1 || closing > 31) {
      errors.closingDay = "Dia deve ser entre 1 e 31";
    }
    const due = Number(dueDay);
    if (!Number.isInteger(due) || due < 1 || due > 31) {
      errors.dueDay = "Dia deve ser entre 1 e 31";
    }

    return { errors, limit };
  }

  async function handleCardSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const { errors, limit } = validateCardForm();
    if (Object.keys(errors).length > 0) {
      setCardErrors(errors);
      return;
    }

    setCardErrors({});
    setCardError(null);
    setSavingCard(true);

    const payload = {
      name: cardName.trim(),
      limitCents: limit,
      closingDay: Number(closingDay),
      dueDay: Number(dueDay),
    };

    const editing = editingCardId;
    const target = editing ? `/api/credit-cards/${editing}` : "/api/credit-cards";
    const method = editing ? "PATCH" : "POST";

    try {
      const response = await fetch(target, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as
        | (CreditCardData & { error?: string })
        | { error?: string };

      if (!response.ok) {
        setCardError(
          "error" in data && data.error
            ? data.error
            : "Não foi possível salvar o cartão. Tente novamente.",
        );
        return;
      }

      const saved = data as CreditCardData;
      setCards((previous) =>
        sortCards(
          editing
            ? previous.map((card) => (card.id === editing ? saved : card))
            : [...previous, saved],
        ),
      );
      resetCardForm();
      showSuccess("Cartão salvo.");
      if (editing) setOpenForm(null);
    } catch {
      setCardError("Não foi possível salvar o cartão. Tente novamente.");
    } finally {
      setSavingCard(false);
    }
  }

  async function toggleCardActive(card: CreditCardData) {
    setBusyId(card.id);
    setError(null);
    const nextActive = !card.active;

    try {
      const response = await fetch(`/api/credit-cards/${card.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: nextActive }),
      });

      if (!response.ok) {
        setError("Não foi possível atualizar o cartão. Tente novamente.");
        return;
      }

      setCards((previous) =>
        previous.map((current) =>
          current.id === card.id ? { ...current, active: nextActive } : current,
        ),
      );
      showSuccess(nextActive ? "Cartão reativado." : "Cartão desativado.");
    } catch {
      setError("Não foi possível atualizar o cartão. Tente novamente.");
    } finally {
      setBusyId(null);
    }
  }

  function startEditCard(card: CreditCardData) {
    if (openForm && openForm !== "card") resetFormState(openForm);
    setEditingCardId(card.id);
    setCardName(card.name);
    setCardLimit(
      card.limitCents === null
        ? ""
        : (card.limitCents / 100).toFixed(2).replace(".", ","),
    );
    setClosingDay(String(card.closingDay));
    setDueDay(String(card.dueDay));
    setCardErrors({});
    setCardError(null);
    setOpenForm("card");
  }

  function validatePurchaseForm(isoDate: string | null): {
    errors: Record<string, string>;
    cents: number | null;
  } {
    const errors: Record<string, string> = {};

    if (!purchaseCardId) errors.cardId = "Selecione um cartão";
    if (!description.trim()) errors.description = "Informe uma descrição";

    const cents = parseAmountToCents(amount);
    if (cents === null) errors.amount = "Informe um valor maior que zero";

    if (isoDate === null) errors.purchaseDate = "Informe a data da compra";

    const number = Number(installmentNumber);
    if (!Number.isInteger(number) || number < 1) {
      errors.installmentNumber = "A parcela deve ser pelo menos 1";
    }
    const total = Number(installmentsTotal);
    if (!Number.isInteger(total) || total < 1) {
      errors.installmentsTotal = "O total de parcelas deve ser pelo menos 1";
    }
    if (
      !errors.installmentNumber &&
      !errors.installmentsTotal &&
      number > total
    ) {
      errors.installmentNumber =
        "A parcela não pode ser maior que o total de parcelas";
    }

    return { errors, cents };
  }

  async function handlePurchaseSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const isoDate = dateMaskToIso(purchaseDate);
    const { errors, cents } = validatePurchaseForm(isoDate);
    if (isoDate === null || Object.keys(errors).length > 0) {
      setPurchaseErrors(errors);
      return;
    }

    setPurchaseErrors({});
    setPurchaseError(null);
    setSavingPurchase(true);

    const payload = {
      cardId: purchaseCardId,
      description: description.trim(),
      amountCents: cents,
      purchaseDate: `${isoDate}T00:00:00`,
      category: normalizeCategoryLabel(category),
      installmentNumber: Number(installmentNumber),
      installmentsTotal: Number(installmentsTotal),
    };

    const editing = editingPurchaseId;
    const target = editing
      ? `/api/card-purchases/${editing}`
      : "/api/card-purchases";
    const method = editing ? "PATCH" : "POST";

    try {
      const response = await fetch(target, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as
        | (CardPurchaseData & { error?: string })
        | { error?: string };

      if (!response.ok) {
        setPurchaseError(
          "error" in data && data.error
            ? data.error
            : "Não foi possível salvar a compra. Tente novamente.",
        );
        return;
      }

      const saved = data as CardPurchaseData;
      setPurchases((previous) =>
        sortPurchases(
          editing
            ? previous.map((purchase) =>
                purchase.id === editing ? saved : purchase,
              )
            : [...previous, saved],
        ),
      );
      // Lançamento seguido: mantém o cartão preenchido para a próxima compra.
      const cardIdUsed = purchaseCardId;
      resetPurchaseForm();
      if (!editing && cardIdUsed) setPurchaseCardId(cardIdUsed);
      showSuccess("Compra salva.");
      if (editing) setOpenForm(null);
    } catch {
      setPurchaseError("Não foi possível salvar a compra. Tente novamente.");
    } finally {
      setSavingPurchase(false);
    }
  }

  function startEditPurchase(
    purchase: CardPurchaseData,
    intent: "explicit" | "row" = "explicit",
  ) {
    if (openForm && openForm !== "purchase") resetFormState(openForm);
    formIntentRef.current = intent;
    setEditingPurchaseId(purchase.id);
    setPurchaseCardId(purchase.cardId);
    setDescription(purchase.description);
    setAmount((purchase.amountCents / 100).toFixed(2).replace(".", ","));
    setPurchaseDate(isoToDateMask(toDateInput(purchase.purchaseDate)));
    setCategory(purchase.category ?? "");
    setInstallmentNumber(String(purchase.installmentNumber));
    setInstallmentsTotal(String(purchase.installmentsTotal));
    setPurchaseErrors({});
    setPurchaseError(null);
    setOpenForm("purchase");
  }

  async function deletePurchase(purchase: CardPurchaseData) {
    if (
      !window.confirm(
        "Excluir esta compra? As parcelas deixam de aparecer na fatura.",
      )
    ) {
      return;
    }

    setBusyId(purchase.id);
    setError(null);

    try {
      const response = await fetch(`/api/card-purchases/${purchase.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        setError("Não foi possível excluir a compra. Tente novamente.");
        return;
      }

      setPurchases((previous) =>
        previous.filter((current) => current.id !== purchase.id),
      );
      if (editingPurchaseId === purchase.id) resetPurchaseForm();
      showSuccess("Compra excluída.");
    } catch {
      setError("Não foi possível excluir a compra. Tente novamente.");
    } finally {
      setBusyId(null);
    }
  }

  function navigateMonth(delta: number) {
    const next = shiftMonth(referenceMonth, delta);
    setReferenceMonth(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("mes", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  /** Cartão vizinho na ordem dos chips, dando a volta na lista. */
  function neighborCard(delta: number): CreditCardData | null {
    if (orderedCards.length === 0) return null;
    const currentIndex = selectedCard
      ? orderedCards.findIndex((card) => card.id === selectedCard.id)
      : -1;
    const base = currentIndex < 0 ? 0 : currentIndex;
    const nextIndex =
      (base + delta + orderedCards.length) % orderedCards.length;
    return orderedCards[nextIndex];
  }

  // Atalhos de teclado: ←/→ troca o cartão, Shift+←/→ muda o mês. O listener
  // é registrado uma vez e sempre chama os handlers do render atual (latest
  // ref); campos de texto e modificadores do navegador são respeitados (ver
  // `resolveCardsShortcut`).
  const shortcutHandlersRef = useRef<{
    selectCard: (cardId: string) => void;
    neighborCard: (delta: number) => CreditCardData | null;
    navigateMonth: (delta: number) => void;
  } | null>(null);
  shortcutHandlersRef.current = { selectCard, neighborCard, navigateMonth };

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      const action = resolveCardsShortcut({
        key: event.key,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        isTextInput: isTextInputTarget(event.target),
      });
      if (!action) return;
      const handlers = shortcutHandlersRef.current;
      if (!handlers) return;

      if (action === "card-prev" || action === "card-next") {
        const card = handlers.neighborCard(action === "card-next" ? 1 : -1);
        if (!card) return;
        event.preventDefault();
        handlers.selectCard(card.id);
        return;
      }
      event.preventDefault();
      handlers.navigateMonth(action === "month-next" ? 1 : -1);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function handleInvoiceAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCard) return;

    const targetCents = parseAmountToCents(adjustmentTarget);
    if (targetCents === null) {
      setAdjustmentFieldError("Informe um valor maior que zero");
      setAdjustmentError(null);
      setAdjustmentMessage(null);
      return;
    }

    const currentCents = currentTotalCents;
    const observacao = adjustmentObservacao.trim();
    if (targetCents < currentCents && !observacao) {
      // Devolução (alvo menor): o motivo é obrigatório.
      setAdjustmentObservacaoError(CARD_OBSERVACAO_ERROR);
      setAdjustmentFieldError(null);
      setAdjustmentError(null);
      setAdjustmentMessage(null);
      return;
    }

    setAdjustmentFieldError(null);
    setAdjustmentObservacaoError(null);
    setAdjustmentError(null);
    setAdjustmentMessage(null);
    setSavingAdjustment(true);

    try {
      const response = await fetch("/api/card-invoices/set-total", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: selectedCard.id,
          monthKey: referenceMonth,
          totalCents: targetCents,
          ...(observacao ? { observacao } : {}),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as
        | (CardPurchaseData & { error?: string })
        | { created?: boolean; currentCents?: number; error?: string };

      if (!response.ok) {
        setAdjustmentError(
          "error" in data && data.error
            ? data.error
            : "Não foi possível ajustar a fatura. Tente novamente.",
        );
        return;
      }

      if (response.status === 201) {
        const purchase = data as CardPurchaseData;
        setAdjustmentMessage({
          type: "success",
          text:
            purchase.amountCents < 0
              ? `Devolução lançada: ${formatCents(-purchase.amountCents)}. Fatura agora soma ${formatCents(targetCents)}`
              : `Ajuste criado: ${formatCents(purchase.amountCents)}. Fatura agora soma ${formatCents(targetCents)}`,
        });
        setAdjustmentTarget("");
        setAdjustmentObservacao("");
        await reload();
        return;
      }

      const currentCents =
        "currentCents" in data && typeof data.currentCents === "number"
          ? data.currentCents
          : targetCents;
      setAdjustmentMessage({
        type: "info",
        text: `A fatura já está no valor informado (${formatCents(currentCents)})`,
      });
    } catch {
      setAdjustmentError("Não foi possível ajustar a fatura. Tente novamente.");
    } finally {
      setSavingAdjustment(false);
    }
  }

  const disabled = savingCard || savingPurchase || busyId !== null || loading;

  return (
    <div className="space-y-6">
      {success && (
        <div
          role="status"
          className="rounded-xl border border-status-ok/30 bg-status-ok/10 px-4 py-3 text-sm font-medium text-status-ok"
        >
          {success}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-status-danger/30 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
        >
          {error}
        </p>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-danger/30 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="rounded-lg bg-red-600 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <section
        aria-label="Faturas do mês"
        className="rounded-2xl border border-border bg-surface p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold text-foreground">
              Fatura de {referenceLabel}
            </h2>
            <TermHelpLink termId="competencia" />
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigateMonth(-1)}
                aria-label="Mês anterior"
                title="Mês anterior (Shift + ←)"
                className="rounded-lg border border-border-strong px-3 py-1.5 text-lg leading-none text-foreground-muted transition hover:bg-surface-raised hover:text-foreground"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => navigateMonth(1)}
                aria-label="Próximo mês"
                title="Próximo mês (Shift + →)"
                className="rounded-lg border border-border-strong px-3 py-1.5 text-lg leading-none text-foreground-muted transition hover:bg-surface-raised hover:text-foreground"
              >
                ›
              </button>
            </div>
            <p className="hidden text-xs text-subtle sm:block">
              ←/→ troca o cartão · Shift+←/→ muda o mês
            </p>
          </div>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-subtle">Carregando…</p>
        ) : cards.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-border-strong bg-surface-raised px-6 py-10 text-center">
            <p className="font-medium text-foreground-muted">
              Nenhum cartão cadastrado ainda
            </p>
            <p className="mt-1 text-sm text-subtle">
              Cadastre um cartão para lançar compras e ver a fatura
            </p>
            <button
              type="button"
              onClick={openNewCardForm}
              disabled={disabled}
              className="mt-4 rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              Cadastrar cartão
            </button>
          </div>
        ) : (
          <>
            <ul className="mt-4 flex flex-wrap gap-2">
              {orderedCards.map((card) => {
                const selected = card.id === selectedCard?.id;
                return (
                  <li key={card.id}>
                    <button
                      type="button"
                      onClick={() => selectCard(card.id)}
                      aria-pressed={selected}
                      className={`block h-full min-w-32 rounded-xl border px-4 py-2.5 text-left transition ${
                        selected
                          ? "border-transparent bg-status-ok/15 ring-2 ring-emerald-500"
                          : !card.active
                            ? "border-status-warn/30 bg-status-warn/10 hover:border-status-warn/40 hover:bg-status-warn/20"
                            : "border-border bg-surface-raised hover:border-border-strong hover:bg-surface-strong"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`max-w-36 truncate text-sm font-medium ${
                            selected
                              ? "text-status-ok"
                              : !card.active
                                ? "text-status-warn/80"
                                : "text-foreground-muted"
                          }`}
                        >
                          {card.name}
                        </span>
                        {!card.active && (
                          <span className="rounded-full bg-status-warn/15 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-status-warn">
                            inativo
                          </span>
                        )}
                      </span>
                      <span
                        className={`mt-1 block text-lg font-bold tabular-nums ${
                          selected ? "text-status-ok" : "text-foreground"
                        }`}
                      >
                        {formatCents(invoiceTotals[card.id] ?? 0)}
                      </span>
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  onClick={openNewCardForm}
                  aria-expanded={openForm === "card"}
                  aria-controls="card-form-panel"
                  disabled={disabled}
                  className="block h-full min-w-32 rounded-xl border border-dashed border-border-strong px-4 py-2.5 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised hover:text-foreground disabled:opacity-60"
                >
                  + Cadastrar cartão
                </button>
              </li>
            </ul>
            <p className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm">
              <span className="text-foreground-muted">Total do mês</span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatCents(monthTotalCents)}
              </span>
            </p>
          </>
        )}
      </section>

      {selectedCard && (
        <section
          aria-label={`Cartão ${selectedCard.name}`}
          className="rounded-2xl border border-border bg-surface p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-foreground">
                <span className="truncate">{selectedCard.name}</span>
                {!selectedCard.active && (
                  <span className="rounded-full bg-status-warn/15 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-status-warn">
                    inativo
                  </span>
                )}
              </h3>
              <p className="text-sm text-subtle">
                Fechamento dia {selectedCard.closingDay} · Vencimento dia{" "}
                {selectedCard.dueDay}
                {cardLimitLabel(selectedCard)}
              </p>
              <TermHelpLink termId="limite-disponivel" />
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => startEditCard(selectedCard)}
                disabled={disabled}
                className="rounded-lg border border-border-strong px-3 py-1.5 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised disabled:opacity-60"
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => toggleCardActive(selectedCard)}
                disabled={disabled}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-60 ${
                  selectedCard.active
                    ? "border border-status-danger/40 text-status-danger hover:bg-status-danger/10"
                    : "border border-status-ok/40 text-status-ok hover:bg-status-ok/10"
                }`}
              >
                {busyId === selectedCard.id
                  ? selectedCard.active
                    ? "Desativando…"
                    : "Reativando…"
                  : selectedCard.active
                    ? "Desativar"
                    : "Reativar"}
              </button>
            </div>
          </div>

          <div className="mt-6">
            <h4 className="text-sm font-medium uppercase tracking-widest text-subtle">
              Extrato da fatura
            </h4>
            {selectedInvoice.lines.length === 0 ? (
              <p className="mt-3 text-foreground-muted">
                Nenhuma parcela deste cartão cai em {referenceLabel}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {selectedInvoice.lines.map((line) => (
                  <li
                    key={`${line.purchaseId}-${line.installmentNumber}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-raised px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">
                        {line.description}
                      </p>
                      <p className="text-sm text-subtle">
                        parcela {line.installmentNumber}/{line.installmentsTotal}{" "}
                        · {categoryLabel(line.category)}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums text-foreground">
                      {formatCents(line.amountCents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 flex items-center justify-between border-t border-border pt-4 text-base">
              <span className="font-medium text-foreground-muted">
                Total da fatura
              </span>
              <span className="text-xl font-bold tabular-nums text-foreground">
                {formatCents(selectedInvoice.totalCents)}
              </span>
            </p>
          </div>

          {selectedFuture.some((month) => month.amountCents > 0) && (
            <p className="mt-3 text-sm text-foreground-muted">
              <span className="font-medium text-foreground">
                Próximas parcelas:
              </span>{" "}
              {selectedFuture
                .filter((month) => month.amountCents > 0)
                .map(
                  (month) =>
                    `${monthLabel(month.monthKey)} ${formatCents(month.amountCents)}`,
                )
                .join(" · ")}
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openNewPurchaseForm}
              aria-expanded={openForm === "purchase"}
              aria-controls="card-purchase-panel"
              disabled={disabled}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              Lançar compra
            </button>
            <button
              type="button"
              onClick={() => toggleForm("adjustment")}
              aria-expanded={openForm === "adjustment"}
              aria-controls="card-adjustment-panel"
              disabled={disabled}
              className={toggleButtonClass(openForm === "adjustment")}
            >
              Definir total da fatura
            </button>
            <button
              type="button"
              onClick={() => toggleForm("import")}
              aria-expanded={openForm === "import"}
              aria-controls="card-import-panel"
              disabled={disabled}
              className={toggleButtonClass(openForm === "import")}
            >
              Importar CSV
            </button>
          </div>

          <div
            id="card-adjustment-panel"
            hidden={openForm !== "adjustment"}
            className="mt-4"
          >
            <h4 className="text-lg font-semibold text-foreground">
              Definir total da fatura
            </h4>
            <p className="mt-1 text-sm text-foreground-muted">
              Informe o total que a fatura de {referenceLabel} deste cartão deve
              ter. A diferença para o total já lançado vira um lançamento
              genérico de ajuste.
            </p>

            <form
              onSubmit={handleInvoiceAdjustment}
              className="mt-4 space-y-4"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Total atual da fatura
                  </span>
                  <div className="rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-foreground">
                    {formatCents(currentTotalCents)}
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Total-alvo (R$)
                  </span>
                  <input
                    ref={adjustmentInputRef}
                    id="card-adjustment-target"
                    name="target"
                    type="text"
                    inputMode="decimal"
                    placeholder="750,00"
                    value={adjustmentTarget}
                    onChange={(event) => {
                      setAdjustmentTarget(event.target.value);
                      setAdjustmentFieldError(null);
                      setAdjustmentError(null);
                      setAdjustmentMessage(null);
                    }}
                    disabled={loading || savingAdjustment}
                    className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                      adjustmentFieldError
                        ? "border-red-500"
                        : "border-border-strong"
                    }`}
                  />
                  {adjustmentFieldError && (
                    <span className="text-sm text-status-danger">
                      {adjustmentFieldError}
                    </span>
                  )}
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-sm font-medium text-foreground-muted">
                  Observação da devolução
                </span>
                <input
                  id="card-adjustment-observacao"
                  name="observacao"
                  type="text"
                  placeholder="Ex.: estorno, compra cancelada"
                  value={adjustmentObservacao}
                  onChange={(event) => {
                    setAdjustmentObservacao(event.target.value);
                    setAdjustmentObservacaoError(null);
                  }}
                  aria-invalid={adjustmentObservacaoError ? true : undefined}
                  disabled={loading || savingAdjustment}
                  className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                    adjustmentObservacaoError
                      ? "border-red-500"
                      : "border-border-strong"
                  }`}
                />
                <span className="block text-xs text-foreground-muted">
                  Obrigatória quando o novo total for menor que o atual — a
                  diferença vira uma devolução na fatura (ex.: estorno,
                  compra cancelada).
                </span>
                {adjustmentObservacaoError && (
                  <span className="text-sm text-status-danger">
                    {adjustmentObservacaoError}
                  </span>
                )}
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={loading || savingAdjustment}
                  className="rounded-lg bg-emerald-600 px-5 py-2 font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {savingAdjustment ? "Salvando…" : "Salvar total"}
                </button>
              </div>

              {adjustmentMessage && (
                <p
                  role="status"
                  className="rounded-lg border border-status-ok/30 bg-status-ok/10 px-4 py-3 text-sm font-medium text-status-ok"
                >
                  {adjustmentMessage.text}
                </p>
              )}

              {adjustmentError && (
                <p
                  role="alert"
                  className="rounded-lg border border-status-danger/30 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
                >
                  {adjustmentError}
                </p>
              )}
            </form>
          </div>

          <div
            id="card-import-panel"
            hidden={openForm !== "import"}
            className="mt-4"
          >
            <InvoiceImportPanel
              key={`${selectedCard.id}:${openForm === "import" ? "open" : "closed"}`}
              cards={cards.map((card) => ({ id: card.id, name: card.name }))}
              initialCardId={selectedCard.id}
            />
          </div>

          <div
            id="card-purchase-panel"
            hidden={openForm !== "purchase"}
            className="mt-4"
          >
            <h4 className="mb-4 text-lg font-semibold text-foreground">
              {editingPurchaseId ? "Editar compra" : "Lançar compra"}
            </h4>

            {purchaseError && (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-status-danger/30 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
              >
                {purchaseError}
              </p>
            )}

            <form
              ref={purchaseFormRef}
              onSubmit={handlePurchaseSubmit}
              className="space-y-4"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Cartão
                  </span>
                  <select
                    id="card-purchase-card"
                    name="cardId"
                    value={purchaseCardId}
                    onChange={(event) => setPurchaseCardId(event.target.value)}
                    disabled={disabled}
                    className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                      purchaseErrors.cardId
                        ? "border-red-500"
                        : "border-border-strong"
                    }`}
                  >
                    <option value="">Selecione um cartão</option>
                    {cards.map((card) => (
                      <option key={card.id} value={card.id}>
                        {card.name}
                        {card.active ? "" : " (inativo)"}
                      </option>
                    ))}
                  </select>
                  {purchaseErrors.cardId && (
                    <span className="text-sm text-status-danger">
                      {purchaseErrors.cardId}
                    </span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Descrição
                  </span>
                  <input
                    ref={purchaseDescInputRef}
                    id="card-purchase-description"
                    name="description"
                    type="text"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    disabled={disabled}
                    className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                      purchaseErrors.description
                        ? "border-red-500"
                        : "border-border-strong"
                    }`}
                  />
                  {purchaseErrors.description && (
                    <span className="text-sm text-status-danger">
                      {purchaseErrors.description}
                    </span>
                  )}
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Valor total (R$)
                  </span>
                  <input
                    id="card-purchase-amount"
                    name="amount"
                    type="text"
                    inputMode="decimal"
                    placeholder="1.234,56"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    disabled={disabled}
                    className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                      purchaseErrors.amount
                        ? "border-red-500"
                        : "border-border-strong"
                    }`}
                  />
                  {purchaseErrors.amount && (
                    <span className="text-sm text-status-danger">
                      {purchaseErrors.amount}
                    </span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Data
                  </span>
                  <MaskedInput
                    id="card-purchase-date"
                    name="purchaseDate"
                    mask="date"
                    value={purchaseDate}
                    onChange={setPurchaseDate}
                    disabled={disabled}
                    className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                      purchaseErrors.purchaseDate
                        ? "border-red-500"
                        : "border-border-strong"
                    }`}
                  />
                  {purchaseErrors.purchaseDate && (
                    <span className="text-sm text-status-danger">
                      {purchaseErrors.purchaseDate}
                    </span>
                  )}
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Parcela (nº)
                  </span>
                  <input
                    id="card-purchase-installment"
                    name="installmentNumber"
                    type="number"
                    min={1}
                    value={installmentNumber}
                    onChange={(event) =>
                      setInstallmentNumber(event.target.value)
                    }
                    disabled={disabled}
                    className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                      purchaseErrors.installmentNumber
                        ? "border-red-500"
                        : "border-border-strong"
                    }`}
                  />
                  {purchaseErrors.installmentNumber && (
                    <span className="text-sm text-status-danger">
                      {purchaseErrors.installmentNumber}
                    </span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Total de parcelas
                  </span>
                  <input
                    id="card-purchase-installments"
                    name="installmentsTotal"
                    type="number"
                    min={1}
                    value={installmentsTotal}
                    onChange={(event) =>
                      setInstallmentsTotal(event.target.value)
                    }
                    disabled={disabled}
                    className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                      purchaseErrors.installmentsTotal
                        ? "border-red-500"
                        : "border-border-strong"
                    }`}
                  />
                  {purchaseErrors.installmentsTotal && (
                    <span className="text-sm text-status-danger">
                      {purchaseErrors.installmentsTotal}
                    </span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="text-sm font-medium text-foreground-muted">
                    Categoria (opcional)
                  </span>
                  <input
                    id="card-purchase-category"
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
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={disabled}
                  className="rounded-lg bg-emerald-600 px-5 py-2 font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {savingPurchase
                    ? "Salvando…"
                    : editingPurchaseId
                      ? "Salvar alterações"
                      : "Lançar compra"}
                </button>
                <button
                  type="button"
                  onClick={() => closeForm("purchase")}
                  disabled={disabled}
                  className="rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised disabled:opacity-60"
                >
                  {editingPurchaseId ? "Cancelar" : "Fechar"}
                </button>
              </div>
            </form>
          </div>

          <div className="mt-8 space-y-3">
            <h4 className="text-sm font-medium uppercase tracking-widest text-subtle">
              Compras do cartão
            </h4>
            {cardPurchases.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-strong bg-surface-raised px-6 py-8 text-center">
                <p className="font-medium text-foreground-muted">
                  Nenhuma compra lançada neste cartão
                </p>
                <button
                  type="button"
                  onClick={openNewPurchaseForm}
                  disabled={disabled}
                  className="mt-4 rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  Lançar compra
                </button>
              </div>
            ) : (
              <ItemTable
                items={cardPurchases}
                getKey={(purchase) => purchase.id}
                primaryHeader="Descrição"
                primary={(purchase) => purchase.description}
                mobileSubtitle={(purchase) =>
                  `${categoryLabel(purchase.category)} · parcela ${purchase.installmentNumber}/${purchase.installmentsTotal} · ${formatDateBr(purchase.purchaseDate)}`
                }
                columns={[
                  {
                    header: "Categoria",
                    desktopOnly: true,
                    render: (purchase) => categoryLabel(purchase.category),
                  },
                  {
                    header: "Data",
                    desktopOnly: true,
                    render: (purchase) => formatDateBr(purchase.purchaseDate),
                  },
                  {
                    header: "Parcela",
                    desktopOnly: true,
                    render: (purchase) =>
                      `${purchase.installmentNumber}/${purchase.installmentsTotal}`,
                  },
                  {
                    header: "Valor",
                    align: "right",
                    render: (purchase) => (
                      <RowValue>
                        {formatCentsValue(purchase.amountCents)}
                      </RowValue>
                    ),
                  },
                ]}
                onRowClick={(purchase) => {
                  if (!disabled) startEditPurchase(purchase, "row");
                }}
                rowState={(purchase) =>
                  busyId === purchase.id
                    ? "busy"
                    : editingPurchaseId === purchase.id
                      ? "selected"
                      : disabled
                        ? "disabled"
                        : "default"
                }
                actions={(purchase) => (
                  <>
                    <RowIconButton
                      label={`Editar compra: ${purchase.description}`}
                      disabled={disabled}
                      onClick={() => startEditPurchase(purchase)}
                    >
                      <PencilIcon />
                    </RowIconButton>
                    <RowIconButton
                      label={`Excluir compra: ${purchase.description}`}
                      tone="danger"
                      busy={busyId === purchase.id}
                      disabled={disabled}
                      onClick={() => deletePurchase(purchase)}
                    >
                      <TrashIcon />
                    </RowIconButton>
                  </>
                )}
              />
            )}
          </div>
        </section>
      )}

      <section
        id="card-form-panel"
        hidden={openForm !== "card"}
        className="rounded-2xl border border-border bg-surface p-6 shadow-sm"
      >
        <h3 className="mb-4 text-lg font-semibold text-foreground">
          {editingCardId ? "Editar cartão" : "Cadastrar cartão"}
        </h3>

        {cardError && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-status-danger/30 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
          >
            {cardError}
          </p>
        )}

        <form
          ref={cardFormRef}
          onSubmit={handleCardSubmit}
          className="space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                Nome
              </span>
              <input
                ref={cardNameInputRef}
                id="card-name"
                name="name"
                type="text"
                value={cardName}
                onChange={(event) => setCardName(event.target.value)}
                disabled={disabled}
                className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                  cardErrors.name ? "border-red-500" : "border-border-strong"
                }`}
              />
              {cardErrors.name && (
                <span className="text-sm text-status-danger">{cardErrors.name}</span>
              )}
            </label>

            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                Limite (R$, opcional)
              </span>
              <input
                id="card-limit"
                name="limit"
                type="text"
                inputMode="decimal"
                placeholder="1.234,56"
                value={cardLimit}
                onChange={(event) => setCardLimit(event.target.value)}
                disabled={disabled}
                className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                  cardErrors.limit ? "border-red-500" : "border-border-strong"
                }`}
              />
              {cardErrors.limit && (
                <span className="text-sm text-status-danger">{cardErrors.limit}</span>
              )}
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                Dia de fechamento
              </span>
              <input
                id="card-closing-day"
                name="closingDay"
                type="number"
                min={1}
                max={31}
                value={closingDay}
                onChange={(event) => setClosingDay(event.target.value)}
                disabled={disabled}
                className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                  cardErrors.closingDay
                    ? "border-red-500"
                    : "border-border-strong"
                }`}
              />
              {cardErrors.closingDay && (
                <span className="text-sm text-status-danger">
                  {cardErrors.closingDay}
                </span>
              )}
            </label>

            <label className="block space-y-1">
              <span className="text-sm font-medium text-foreground-muted">
                Dia de vencimento
              </span>
              <input
                id="card-due-day"
                name="dueDay"
                type="number"
                min={1}
                max={31}
                value={dueDay}
                onChange={(event) => setDueDay(event.target.value)}
                disabled={disabled}
                className={`w-full rounded-lg border bg-surface-raised px-3 py-2 text-foreground outline-none focus:border-emerald-500 disabled:bg-surface-strong ${
                  cardErrors.dueDay ? "border-red-500" : "border-border-strong"
                }`}
              />
              {cardErrors.dueDay && (
                <span className="text-sm text-status-danger">
                  {cardErrors.dueDay}
                </span>
              )}
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={disabled}
              className="rounded-lg bg-emerald-600 px-5 py-2 font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {savingCard
                ? "Salvando…"
                : editingCardId
                  ? "Salvar alterações"
                  : "Cadastrar cartão"}
            </button>
            <button
              type="button"
              onClick={() => closeForm("card")}
              disabled={disabled}
              className="rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised disabled:opacity-60"
            >
              {editingCardId ? "Cancelar" : "Fechar"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
