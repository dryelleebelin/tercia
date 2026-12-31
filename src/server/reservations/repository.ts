/**
 * As transações da reserva.
 *
 * Todas pegam os bloqueios na mesma ordem: primeiro o do visitante, depois o das peças, da menor
 * para a maior. Uma reserva só muda enquanto a peça dela está bloqueada. Assim dois pedidos nunca
 * decidem ao mesmo tempo sobre a mesma peça, e duas trocas cruzadas não travam uma à outra.
 */
import { and, asc, eq, gt, inArray, lte, sql } from "drizzle-orm";
import type { DialId } from "@/domain/dial/dials";
import {
  ACTIVE_STATUSES,
  cancel,
  confirm,
  hold,
  type Outcome,
  type Refusal,
  type Reservation,
} from "@/domain/reservation/reservation";
import type { Database, Transaction } from "../db/client";
import { pieces, reservations } from "../db/schema";

export interface PieceReservation extends Reservation {
  readonly code: string;
  readonly dial: DialId;
  readonly number: number;
}

export interface Visit {
  readonly visitorHash: string;
  readonly now: Date;
}

export type Changed =
  | { readonly ok: true; readonly reservation: PieceReservation }
  | { readonly ok: false; readonly reason: Refusal | "not_found" };

const VIEW = {
  code: reservations.code,
  dial: pieces.dial,
  number: pieces.number,
  status: reservations.status,
  expiresAt: reservations.expiresAt,
  confirmedAt: reservations.confirmedAt,
};
const PIECE = { pieceId: reservations.pieceId };

const active = inArray(reservations.status, ACTIVE_STATUSES);

/** Os números de uma cor que estão presos agora. */
export async function takenNumbers(db: Database, dial: DialId, now: Date): Promise<number[]> {
  const rows = await db
    .select({ number: pieces.number })
    .from(reservations)
    .innerJoin(pieces, eq(pieces.id, reservations.pieceId))
    .where(and(eq(pieces.dial, dial), active, gt(reservations.expiresAt, now)))
    .orderBy(asc(pieces.number));
  return rows.map(({ number }) => number);
}

/** A reserva ativa do visitante, se houver. */
export async function currentReservation(
  db: Database,
  { visitorHash, now }: Visit,
): Promise<PieceReservation | undefined> {
  const [found] = await db
    .select(VIEW)
    .from(reservations)
    .innerJoin(pieces, eq(pieces.id, reservations.pieceId))
    .where(and(eq(reservations.visitorHash, visitorHash), active, gt(reservations.expiresAt, now)));
  return found;
}

/** A reserva de um código, com a informação de quem pergunta ser ou não quem reservou. */
export async function reservationByCode(
  db: Database,
  code: string,
  visitorHash: string | undefined,
): Promise<{ reservation: PieceReservation; isOwner: boolean } | undefined> {
  const [found] = await db
    .select({ ...VIEW, owner: reservations.visitorHash })
    .from(reservations)
    .innerJoin(pieces, eq(pieces.id, reservations.pieceId))
    .where(eq(reservations.code, code));
  if (!found) return undefined;
  const { owner, ...reservation } = found;
  return { reservation, isOwner: owner === visitorHash };
}

/**
 * Segura um número. Se a pessoa já tinha outro, ele é solto na mesma transação. Se o novo estiver
 * ocupado, nada muda e ela continua com o que tinha.
 */
export function holdPiece(
  db: Database,
  { dial, number, code }: { dial: DialId; number: number; code: string },
  { visitorHash, now }: Visit,
): Promise<{ created: boolean; reservation: PieceReservation } | "taken"> {
  return db.transaction(async (tx) => {
    await lockVisitor(tx, visitorHash);
    const [piece] = await tx
      .select({ id: pieces.id })
      .from(pieces)
      .where(and(eq(pieces.dial, dial), eq(pieces.number, number)));
    if (!piece) throw new Error(`A peça ${dial} ${number} não está no banco.`);
    const [mine] = await tx
      .select(PIECE)
      .from(reservations)
      .where(and(eq(reservations.visitorHash, visitorHash), active));

    await lockPieces(tx, mine ? [piece.id, mine.pieceId] : [piece.id], now);

    const [holder] = await tx
      .select({ ...VIEW, owner: reservations.visitorHash })
      .from(reservations)
      .innerJoin(pieces, eq(pieces.id, reservations.pieceId))
      .where(and(eq(reservations.pieceId, piece.id), active));
    if (holder) {
      const { owner, ...reservation } = holder;
      return owner === visitorHash ? { created: false, reservation } : "taken";
    }

    await tx
      .update(reservations)
      .set({ status: "canceled" })
      .where(and(eq(reservations.visitorHash, visitorHash), active));
    const held = hold(now);
    await tx
      .insert(reservations)
      .values({ ...held, pieceId: piece.id, code, visitorHash, createdAt: now });
    return { created: true, reservation: { ...held, code, dial, number } };
  });
}

export function confirmReservation(db: Database, code: string, visit: Visit): Promise<Changed> {
  return change(db, code, visit, confirm);
}

export function cancelReservation(db: Database, code: string, visit: Visit): Promise<Changed> {
  return change(db, code, visit, cancel);
}

/** Muda a situação de uma reserva com a peça bloqueada. Quem não reservou recebe "não encontrada". */
function change(
  db: Database,
  code: string,
  { visitorHash, now }: Visit,
  rule: (reservation: Reservation, now: Date) => Outcome,
): Promise<Changed> {
  return db.transaction(async (tx) => {
    await lockVisitor(tx, visitorHash);
    const mine = and(eq(reservations.code, code), eq(reservations.visitorHash, visitorHash));
    const [target] = await tx.select(PIECE).from(reservations).where(mine);
    if (!target) return { ok: false, reason: "not_found" };
    await lockPieces(tx, [target.pieceId], now);

    const [current] = await tx
      .select(VIEW)
      .from(reservations)
      .innerJoin(pieces, eq(pieces.id, reservations.pieceId))
      .where(mine);
    if (!current) return { ok: false, reason: "not_found" };
    const outcome = rule(current, now);
    if (!outcome.ok) return outcome;
    const { status, expiresAt, confirmedAt } = outcome.reservation;
    if (status !== current.status) {
      await tx.update(reservations).set({ status, expiresAt, confirmedAt }).where(mine);
    }
    return { ok: true, reservation: { ...current, status, expiresAt, confirmedAt } };
  });
}

/** Pedidos da mesma pessoa entram um de cada vez. O bloqueio acaba com a transação. */
async function lockVisitor(tx: Transaction, visitorHash: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${visitorHash}, 0))`);
}

/** Bloqueia as peças e registra o que venceu nelas, para o índice único aceitar a próxima. */
async function lockPieces(tx: Transaction, ids: readonly number[], now: Date): Promise<void> {
  await tx
    .select({ id: pieces.id })
    .from(pieces)
    .where(inArray(pieces.id, [...ids]))
    .orderBy(asc(pieces.id))
    .for("update");
  await tx
    .update(reservations)
    .set({ status: "expired" })
    .where(and(inArray(reservations.pieceId, [...ids]), active, lte(reservations.expiresAt, now)));
}
