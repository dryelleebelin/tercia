/** As rotas da reserva: do pedido HTTP à resposta. As páginas em `src/pages/api` só chamam daqui. */
import { z } from "zod";
import { DIAL_IDS } from "@/domain/dial/dials";
import { isPieceNumber, paddedNumber } from "@/domain/reservation/edition";
import { settledStatus } from "@/domain/reservation/reservation";
import type { Database } from "../db/client";
import { addressHmac, hashToken, newCode, newToken, visitorCookie, visitorToken } from "./identity";
import { forgetOldAttempts, registerAttempt } from "./rate-limit";
import {
  cancelReservation,
  confirmReservation,
  currentReservation,
  holdPiece,
  reservationByCode,
  takenNumbers,
  type Changed,
  type PieceReservation,
} from "./repository";
import type { ErrorCode, PiecesAnswer, ReservationView } from "./contract";

export interface Services {
  readonly db: Database;
  readonly addressKey: string;
  readonly now: () => Date;
}

const ERRORS: Readonly<Record<ErrorCode, readonly [status: number, message: string]>> = {
  invalid_request: [400, "Escolha uma das quatro cores e um número de 1 a 50."],
  foreign_origin: [403, "Este pedido precisa partir da página da Tércia."],
  not_found: [404, "Não encontramos essa reserva neste navegador."],
  taken: [409, "Esse número acabou de ser reservado."],
  expired: [410, "O prazo dessa reserva acabou e o número voltou para a série."],
  canceled: [410, "Essa reserva foi cancelada."],
  too_many_attempts: [429, "Foram muitas tentativas seguidas. Espere um pouco e tente de novo."],
  unavailable: [503, "A reserva está fora do ar. Tente de novo em instantes."],
};

const dialSchema = z.enum(DIAL_IDS);
const holdSchema = z.object({ dial: dialSchema, number: z.number().refine(isPieceNumber) });

/** GET /api/pieces?dial= */
export function listPieces(request: Request, services: Services): Promise<Response> {
  return guarded(async () => {
    const { db } = services;
    const now = services.now();
    const dial = dialSchema.safeParse(new URL(request.url).searchParams.get("dial"));
    if (!dial.success) return failure("invalid_request");
    await forgetOldAttempts(db, now);
    const token = visitorToken(request);
    const [taken, mine] = await Promise.all([
      takenNumbers(db, dial.data, now),
      token ? currentReservation(db, { visitorHash: hashToken(token), now }) : undefined,
    ]);
    const answer: PiecesAnswer = { dial: dial.data, taken, mine: mine ? view(mine, now) : null };
    return json(200, answer);
  });
}

/** POST /api/reservations */
export function createReservation(
  request: Request,
  services: Services,
  address: string,
): Promise<Response> {
  return guarded(async () => {
    const { db } = services;
    const now = services.now();
    const url = new URL(request.url);
    if (!sameOrigin(request)) return failure("foreign_origin");
    const body = holdSchema.safeParse(await request.json().catch(() => undefined));
    if (!body.success) return failure("invalid_request");

    await forgetOldAttempts(db, now);
    const wait = await registerAttempt(db, addressHmac(address, services.addressKey), now);
    if (wait !== undefined)
      return failure("too_many_attempts", {}, { "Retry-After": String(wait) });

    const { dial, number } = body.data;
    const token = visitorToken(request) ?? newToken();
    const visit = { visitorHash: hashToken(token), now };
    const result = await holdPiece(db, { dial, number, code: newCode() }, visit);
    if (result === "taken") {
      return failure("taken", {
        message: `O ${paddedNumber(number)} acabou de ser reservado.`,
        taken: await takenNumbers(db, dial, now),
      });
    }
    return json(result.created ? 201 : 200, view(result.reservation, now), {
      "Set-Cookie": visitorCookie(token, url),
    });
  });
}

/** POST /api/reservations/[codigo]/confirm */
export function confirm(request: Request, services: Services, code: string): Promise<Response> {
  return changeOwn(request, services, code, confirmReservation);
}

/** DELETE /api/reservations/[codigo] */
export function cancel(request: Request, services: Services, code: string): Promise<Response> {
  return changeOwn(request, services, code, cancelReservation);
}

/** A reserva de um código, para a página dela. A situação já considera o vencimento. */
export async function findPiece(
  request: Request,
  { db, now }: Services,
  code: string,
): Promise<{ reservation: ReservationView; isOwner: boolean } | undefined> {
  const token = visitorToken(request);
  const found = await reservationByCode(db, code, token && hashToken(token));
  if (!found) return undefined;
  const { reservation, isOwner } = found;
  const status = settledStatus(reservation, now());
  return { reservation: view({ ...reservation, status }, now()), isOwner };
}

function changeOwn(
  request: Request,
  services: Services,
  code: string,
  change: typeof confirmReservation,
): Promise<Response> {
  return guarded(async () => {
    if (!sameOrigin(request)) return failure("foreign_origin");
    const token = visitorToken(request);
    if (!token) return failure("not_found");
    const now = services.now();
    const result: Changed = await change(services.db, code, { visitorHash: hashToken(token), now });
    return result.ok ? json(200, view(result.reservation, now)) : failure(result.reason);
  });
}

/** O navegador sempre manda a origem nestes métodos. Sem ela, ou com outra, o pedido não é daqui. */
function sameOrigin(request: Request): boolean {
  return request.headers.get("origin") === new URL(request.url).origin;
}

/** O tempo que falta vai pronto: o relógio do navegador pode estar errado. */
function view(reservation: PieceReservation, now: Date): ReservationView {
  const { code, dial, number, status, expiresAt } = reservation;
  return {
    code,
    dial,
    number,
    status,
    expiresAt: expiresAt.toISOString(),
    remaining: Math.max(0, expiresAt.getTime() - now.getTime()),
  };
}

async function guarded(answer: () => Promise<Response>): Promise<Response> {
  try {
    return await answer();
  } catch (error) {
    console.error("Falha na reserva:", error);
    return failure("unavailable");
  }
}

function failure(code: ErrorCode, extra: object = {}, headers: Record<string, string> = {}) {
  const [status, message] = ERRORS[code];
  return json(status, { error: code, message, ...extra }, headers);
}

function json(status: number, body: object, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}
