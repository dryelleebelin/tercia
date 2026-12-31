import { and, asc, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { countsSince, forgetsBefore, retryAfter } from "@/domain/reservation/attempts";
import type { Database } from "../db/client";
import { attempts } from "../db/schema";

/** Registra a tentativa, ou devolve em quantos segundos o endereço pode tentar de novo. */
export function registerAttempt(
  db: Database,
  addressHmac: string,
  now: Date,
): Promise<number | undefined> {
  return db.transaction(async (tx) => {
    // Sem o bloqueio, pedidos simultâneos contariam as mesmas nove tentativas e passariam todos.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${addressHmac}, 1))`);
    const recent = await tx
      .select({ at: attempts.at })
      .from(attempts)
      .where(and(eq(attempts.addressHmac, addressHmac), gt(attempts.at, countsSince(now))));
    const wait = retryAfter(
      recent.map(({ at }) => at),
      now,
    );
    if (wait === undefined) await tx.insert(attempts).values({ addressHmac, at: now });
    return wait;
  });
}

/**
 * Apaga o que passou de uma hora. Roda a cada leitura da grade e a cada reserva, porque não há
 * tarefa agendada. Linha que outro pedido já está apagando é pulada.
 */
export async function forgetOldAttempts(db: Database, now: Date): Promise<void> {
  const old = db
    .select({ id: attempts.id })
    .from(attempts)
    .where(lt(attempts.at, forgetsBefore(now)))
    .orderBy(asc(attempts.id))
    .for("update", { skipLocked: true });
  await db.delete(attempts).where(inArray(attempts.id, old));
}
