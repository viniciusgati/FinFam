/**
 * Carga dos **riscos por cartão** do dashboard: um marcador por cartão ativo
 * cujo **próximo fechamento** cai na janela do ciclo exibido (ver
 * `card-cycle.ts`).
 *
 * A página é só orquestração: esta função consulta o banco e devolve os
 * marcadores prontos (cor efetiva, hover e rótulo do chip já resolvidos), na
 * ordem dos cartões. Cartões cujo próximo fechamento cai em outro ciclo não
 * entram — cada cartão aparece exatamente no ciclo em que sua fatura fecha.
 * Nenhuma leitura adicional de compras — o risco é a posição do fechamento,
 * independente do valor da fatura.
 */

import {
  cardCycleMarker,
  type CardCycleMarker,
  type CardCycleWindow,
} from "./card-cycle";
import { prisma } from "./db";
import { resolveTimeZone } from "./time";

/**
 * Marcadores dos cartões **ativos**, ordenados por nome, limitados aos que
 * fecham dentro da janela exibida. Um cartão ativo sempre tem próximo
 * fechamento; sem cor cadastrada o fallback deriva do nome.
 */
export async function loadCardCycleMarkers(
  window: CardCycleWindow,
  now: Date = new Date(),
): Promise<CardCycleMarker[]> {
  const timeZone = resolveTimeZone();
  const cards = await prisma.creditCard.findMany({
    where: { active: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, color: true, closingDay: true },
  });

  return cards.flatMap((card) => {
    const marker = cardCycleMarker(
      {
        id: card.id,
        name: card.name,
        color: card.color,
        closingDay: card.closingDay,
      },
      window,
      now,
      timeZone,
    );
    return marker ? [marker] : [];
  });
}
