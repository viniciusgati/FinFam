import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  CARD_OBSERVACAO_ERROR,
} from "@/lib/card-adjustment";
import {
  adjustmentPurchaseDate,
  computeInvoiceAdjustment,
} from "@/lib/invoice-adjustment";
import {
  cardPurchaseLookbackStart,
  cardPurchaseWindowEnd,
} from "@/lib/invoices";
import { firstErrorMessage, invoiceSetTotalSchema } from "@/lib/validation";

export const runtime = "nodejs";

/**
 * Define o total da fatura de um cartão num mês (história #231).
 *
 * - Alvo **maior** que o lançado: cria um `CardPurchase` à vista com a
 *   diferença (descrição "Ajuste de fatura", categoria "Ajuste").
 * - Alvo **menor**: cria a **devolução** — `CardPurchase` à vista de valor
 *   negativo (descrição `Devolução de fatura — <observação>`), que reduz o
 *   total da fatura e o consumo do ciclo. A **observação é obrigatória**:
 *   sem ela, responde 400 sem criar nada.
 * - Alvo igual: no-op.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await request.json().catch(() => null);
  const parsed = invoiceSetTotalSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: firstErrorMessage(parsed.error) },
      { status: 400 },
    );
  }

  const { cardId, monthKey, totalCents } = parsed.data;

  const card = await prisma.creditCard.findUnique({ where: { id: cardId } });
  if (!card) {
    return NextResponse.json({ error: "Cartão não encontrado" }, { status: 400 });
  }

  const purchases = await prisma.cardPurchase.findMany({
    where: {
      cardId,
      purchaseDate: {
        gte: cardPurchaseLookbackStart(monthKey),
        lt: cardPurchaseWindowEnd(monthKey),
      },
    },
    include: { card: true },
  });

  const { currentCents, diffCents } = computeInvoiceAdjustment(
    purchases,
    cardId,
    monthKey,
    totalCents,
  );

  if (diffCents === 0) {
    return NextResponse.json({ created: false, currentCents });
  }

  const purchaseDate = adjustmentPurchaseDate(
    { closingDay: card.closingDay, dueDay: card.dueDay },
    monthKey,
  );

  if (diffCents < 0) {
    const observacao = parsed.data.observacao?.trim() ?? "";
    if (!observacao) {
      return NextResponse.json(
        { error: CARD_OBSERVACAO_ERROR },
        { status: 400 },
      );
    }

    const purchase = await prisma.cardPurchase.create({
      data: {
        cardId,
        description: `Devolução de fatura — ${observacao}`,
        amountCents: diffCents,
        purchaseDate,
        category: "Ajuste",
        installmentNumber: 1,
        installmentsTotal: 1,
      },
      include: { card: true },
    });

    return NextResponse.json(purchase, { status: 201 });
  }

  const purchase = await prisma.cardPurchase.create({
    data: {
      cardId,
      description: "Ajuste de fatura",
      amountCents: diffCents,
      purchaseDate,
      category: "Ajuste",
      installmentNumber: 1,
      installmentsTotal: 1,
    },
    include: { card: true },
  });

  return NextResponse.json(purchase, { status: 201 });
}
