/**
 * Carga dos **riscos por cartão** do dashboard: um marcador por cartão ativo,
 * posicionado no % de dias decorridos do próprio ciclo de fechamento (ver
 * `card-cycle.ts`).
 *
 * A página é só orquestração: esta função consulta o banco e devolve os
 * marcadores prontos (cor efetiva, hover e rótulo do chip já resolvidos).
 * Nenhuma leitura adicional de compras — o risco é a posição no ciclo do
 * cartão, independente do valor da fatura.
 */

import { cardCycleMarker, type CardCycleMarker } from "./card-cycle";
import { prisma } from "./db";
import { resolveTimeZone } from "./time";

/**
 * Marcadores dos cartões **ativos**, ordenados por nome — a mesma ordem dos
 * chips de cartão do app. Um cartão ativo sempre gera marcador, mesmo sem
 * cor cadastrada (fallback deriva do nome) e sem compras.
 */
export async function loadCardCycleMarkers(
  now: Date = new Date(),
): Promise<CardCycleMarker[]> {
  const timeZone = resolveTimeZone();
  const cards = await prisma.creditCard.findMany({
    where: { active: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, color: true, closingDay: true },
  });

  return cards.map((card) =>
    cardCycleMarker(
      {
        id: card.id,
        name: card.name,
        color: card.color,
        closingDay: card.closingDay,
      },
      now,
      timeZone,
    ),
  );
}
