import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
// Caminho relativo: o drizzle-kit lê este arquivo sem conhecer o atalho "@".
import { DIAL_IDS } from "../../domain/dial/dials";
import { STATUSES } from "../../domain/reservation/reservation";

export const dial = pgEnum("dial", DIAL_IDS);
export const reservationStatus = pgEnum("reservation_status", STATUSES);

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const pieces = pgTable(
  "pieces",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    dial: dial("dial").notNull(),
    number: integer("number").notNull(),
  },
  (table) => [
    unique("pieces_dial_number").on(table.dial, table.number),
    check("pieces_number_in_edition", sql`${table.number} between 1 and 50`),
  ],
);

export const reservations = pgTable(
  "reservations",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    pieceId: integer("piece_id")
      .notNull()
      .references(() => pieces.id),
    /** Vai no endereço da página. É sorteado e não revela a peça. */
    code: text("code").notNull().unique("reservations_code"),
    visitorHash: text("visitor_hash").notNull(),
    status: reservationStatus("status").notNull(),
    createdAt: instant("created_at").notNull(),
    expiresAt: instant("expires_at").notNull(),
    confirmedAt: instant("confirmed_at"),
  },
  (table) => [
    // A garantia final da série: o banco recusa a segunda reserva ativa da mesma peça.
    uniqueIndex("reservations_one_active_per_piece")
      .on(table.pieceId)
      .where(sql`${table.status} in ('held', 'confirmed')`),
    uniqueIndex("reservations_one_active_per_visitor")
      .on(table.visitorHash)
      .where(sql`${table.status} in ('held', 'confirmed')`),
  ],
);

export const attempts = pgTable(
  "attempts",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    /** HMAC do endereço de rede. O endereço em si nunca é gravado. */
    addressHmac: text("address_hmac").notNull(),
    at: instant("at").notNull(),
  },
  (table) => [
    index("attempts_address_at").on(table.addressHmac, table.at),
    index("attempts_at").on(table.at),
  ],
);
