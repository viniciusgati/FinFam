-- Cor do cartão para os riscos por cartão no dashboard (hex #rrggbb).
-- `null` mantém o comportamento anterior: a cor é derivada do nome pela
-- paleta fixa em `src/lib/card-cycle.ts`.
ALTER TABLE "credit_cards" ADD COLUMN "color" TEXT;
