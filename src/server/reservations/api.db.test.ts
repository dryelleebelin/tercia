import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { DialId } from "@/domain/dial/dials";
import { NUMBERS } from "@/domain/reservation/edition";
import { connect } from "../db/client";
import { attempts, reservations } from "../db/schema";
import { cancel, confirm, createReservation, findPiece, listPieces, type Services } from "./api";
import type { ErrorAnswer, PiecesAnswer, ReservationView } from "./contract";

const ORIGIN = "https://tercia.test";
const START = Date.parse("2026-12-31T13:00:00Z");
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

const { db, close } = connect(inject("databaseUrl"), 20);
let time = START;
const services: Services = { db, addressKey: "chave-de-teste", now: () => new Date(time) };
let addresses = 0;

afterAll(close);

beforeEach(async () => {
  time = START;
  await db.execute(sql`truncate ${reservations}, ${attempts}`);
});

/** Uma pessoa: um navegador com o próprio cookie e, por padrão, um endereço só dela. */
class Visitor {
  cookie: string | undefined;
  constructor(readonly address = `10.0.0.${++addresses}`) {}

  private request(path: string, method: string, body?: unknown, origin: string | null = ORIGIN) {
    const headers = new Headers();
    if (origin !== null) headers.set("Origin", origin);
    if (this.cookie !== undefined) headers.set("Cookie", this.cookie);
    return new Request(new URL(path, ORIGIN), {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  async hold(number: unknown, dial: unknown = "salmao", origin?: string | null) {
    const request = this.request("/api/reservations", "POST", { dial, number }, origin);
    const response = await createReservation(request, services, this.address);
    this.cookie = response.headers.get("Set-Cookie")?.split(";")[0] ?? this.cookie;
    return response;
  }

  /** Segura e devolve a reserva, para os testes que começam depois disso. */
  async holding(number: number, dial: DialId = "salmao") {
    const response = await this.hold(number, dial);
    expect(response.status).toBe(201);
    return (await response.json()) as ReservationView;
  }

  confirm(code: string, origin?: string | null) {
    const path = `/api/reservations/${code}/confirm`;
    return confirm(this.request(path, "POST", undefined, origin), services, code);
  }

  cancel(code: string, origin?: string | null) {
    const path = `/api/reservations/${code}`;
    return cancel(this.request(path, "DELETE", undefined, origin), services, code);
  }

  open(code: string) {
    return findPiece(this.request(`/reserva/${code}`, "GET"), services, code);
  }

  async grid(dial: DialId = "salmao") {
    const response = await listPieces(this.request(`/api/pieces?dial=${dial}`, "GET"), services);
    expect(response.status).toBe(200);
    return (await response.json()) as PiecesAnswer;
  }
}

const count = (rows: readonly unknown[]) => rows.length;
const byStatus = (status: "held" | "confirmed" | "expired" | "canceled") =>
  db.select().from(reservations).where(eq(reservations.status, status));
const statuses = (responses: readonly Response[]) =>
  responses.map(({ status }) => status).sort((a, b) => a - b);

describe("disputa", () => {
  it("de 50 pedidos ao mesmo tempo para o mesmo número, um só recebe", async () => {
    const visitors = Array.from({ length: 50 }, () => new Visitor());
    const responses = await Promise.all(visitors.map((visitor) => visitor.hold(7)));
    expect(statuses(responses)).toEqual([201, ...Array.from({ length: 49 }, () => 409)]);
    expect(count(await byStatus("held"))).toBe(1);
    expect(count(await db.select().from(reservations))).toBe(1);
  });

  it("quem perde recebe o aviso e a grade atualizada", async () => {
    await new Visitor().holding(6);
    await new Visitor().holding(7);
    const response = await new Visitor().hold(7);
    expect(response.status).toBe(409);
    const answer = (await response.json()) as ErrorAnswer;
    expect(answer).toEqual({
      error: "taken",
      message: "O 07 acabou de ser reservado.",
      taken: [6, 7],
    });
  });

  it("o banco recusa a segunda reserva ativa mesmo sem passar pela regra", async () => {
    await new Visitor().holding(7);
    const [first] = await db.select().from(reservations);
    if (!first) throw new Error("Falta a reserva.");
    const second = db.insert(reservations).values({
      pieceId: first.pieceId,
      code: "outro",
      visitorHash: "outra pessoa",
      status: "held",
      createdAt: first.createdAt,
      expiresAt: first.expiresAt,
    });
    await expect(second).rejects.toMatchObject({
      cause: { code: "23505", constraint: "reservations_one_active_per_piece" },
    });
  });

  it("quando o prazo vence, 20 pedidos juntos também só dão um número", async () => {
    await new Visitor().holding(7);
    time += 10 * MINUTE;
    const visitors = Array.from({ length: 20 }, () => new Visitor());
    const responses = await Promise.all(visitors.map((visitor) => visitor.hold(7)));
    expect(statuses(responses)).toEqual([201, ...Array.from({ length: 19 }, () => 409)]);
    expect([count(await byStatus("held")), count(await byStatus("expired"))]).toEqual([1, 1]);
  });
});

describe("prazo", () => {
  it("aos 9 min 59 s o número está preso, e aos 10 min 00 s está livre", async () => {
    await new Visitor().holding(7);
    const other = new Visitor();
    time = START + 9 * MINUTE + 59 * SECOND;
    expect((await other.hold(7)).status).toBe(409);
    expect((await other.grid()).taken).toEqual([7]);
    time = START + 10 * MINUTE;
    expect((await other.grid()).taken).toEqual([]);
    expect((await other.hold(7)).status).toBe(201);
  });

  it("confirmada, vale 24 horas e depois o número volta", async () => {
    const owner = new Visitor();
    const { code } = await owner.holding(7);
    time += MINUTE;
    const confirmed = (await (await owner.confirm(code)).json()) as ReservationView;
    expect(confirmed).toMatchObject({ status: "confirmed", remaining: 24 * HOUR });
    time += 24 * HOUR - 1;
    expect((await owner.grid()).taken).toEqual([7]);
    time += 1;
    expect(await owner.grid()).toEqual({ dial: "salmao", taken: [], mine: null });
    expect((await new Visitor().hold(7)).status).toBe(201);
  });
});

describe("confirmar", () => {
  it("depois do prazo responde 410 e não toma o número de quem o pegou", async () => {
    const late = new Visitor();
    const { code } = await late.holding(7);
    time += 10 * MINUTE;
    const next = new Visitor();
    const theirs = await next.holding(7);
    const response = await late.confirm(code);
    expect(response.status).toBe(410);
    expect(await response.json()).toMatchObject({ error: "expired" });
    expect((await next.grid()).mine).toEqual(theirs);
    expect(count(await byStatus("confirmed"))).toBe(0);
  });

  it("dez vezes em paralelo gera uma confirmação só, com o mesmo prazo", async () => {
    const owner = new Visitor();
    const { code } = await owner.holding(7);
    const responses = await Promise.all(Array.from({ length: 10 }, () => owner.confirm(code)));
    expect(new Set(statuses(responses))).toEqual(new Set([200]));
    time += HOUR;
    const again = (await (await owner.confirm(code)).json()) as ReservationView;
    expect(again.expiresAt).toBe(new Date(START + 24 * HOUR).toISOString());
    expect(count(await byStatus("confirmed"))).toBe(1);
  });

  it("no instante em que o prazo vence, a disputa com quem quer o número tem um só vencedor", async () => {
    const late = new Visitor();
    const { code } = await late.holding(7);
    time += 10 * MINUTE;
    const next = new Visitor();
    const [confirmation, hold] = await Promise.all([late.confirm(code), next.hold(7)]);
    expect([confirmation.status, hold.status]).toEqual([410, 201]);
  });

  it("por outra pessoa, responde 404", async () => {
    const { code } = await new Visitor().holding(7);
    const other = new Visitor();
    await other.holding(8);
    expect((await other.confirm(code)).status).toBe(404);
  });
});

describe("trocar de número", () => {
  it("solta o anterior", async () => {
    const owner = new Visitor();
    await owner.holding(7);
    const second = await owner.holding(8, "ceu");
    expect((await owner.grid("salmao")).taken).toEqual([]);
    expect(await owner.grid("ceu")).toEqual({ dial: "ceu", taken: [8], mine: second });
  });

  it("para um ocupado não perde o que tinha", async () => {
    await new Visitor().holding(8);
    const owner = new Visitor();
    const first = await owner.holding(7);
    expect((await owner.hold(8)).status).toBe(409);
    expect(await owner.grid()).toEqual({ dial: "salmao", taken: [7, 8], mine: first });
  });

  it("escolher o que já é seu devolve a mesma reserva, sem esticar o prazo", async () => {
    const owner = new Visitor();
    const first = await owner.holding(7);
    time += MINUTE;
    const again = await owner.hold(7);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ ...first, remaining: 9 * MINUTE });
  });

  it("vários ao mesmo tempo terminam com exatamente um", async () => {
    const owner = new Visitor();
    await owner.holding(1);
    const responses = await Promise.all([2, 3, 4, 5, 6].map((number) => owner.hold(number)));
    expect(new Set(statuses(responses))).toEqual(new Set([201]));
    expect(count(await byStatus("held"))).toBe(1);
    expect((await owner.grid()).taken).toHaveLength(1);
  });

  it("trocas cruzadas não travam uma à outra e ninguém fica sem número", async () => {
    for (let round = 0; round < 5; round++) {
      const [one, two] = [new Visitor(), new Visitor()];
      await one.holding(20 + round);
      await two.holding(30 + round);
      const responses = await Promise.all([one.hold(30 + round), two.hold(20 + round)]);
      for (const { status } of responses) expect([201, 409]).toContain(status);
      expect((await one.grid()).mine).not.toBeNull();
      expect((await two.grid()).mine).not.toBeNull();
    }
    expect(count(await byStatus("held"))).toBe(10);
  });
});

describe("cancelar", () => {
  it("solta o número na hora", async () => {
    const owner = new Visitor();
    const { code } = await owner.holding(7);
    const response = await owner.cancel(code);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "canceled" });
    expect(await owner.grid()).toEqual({ dial: "salmao", taken: [], mine: null });
    expect((await owner.confirm(code)).status).toBe(410);
  });

  it("quem não tem o cookie, ou tem outro, recebe 404 e a reserva continua", async () => {
    const owner = new Visitor();
    const { code } = await owner.holding(7);
    const other = new Visitor();
    expect((await other.cancel(code)).status).toBe(404);
    await other.holding(8);
    expect((await other.cancel(code)).status).toBe(404);
    expect((await owner.cancel("nao-existe")).status).toBe(404);
    expect((await owner.grid()).taken).toEqual([7, 8]);
  });
});

describe("página da reserva", () => {
  it("mostra a peça a quem recebe o link, e só quem reservou é tratado como dono", async () => {
    const owner = new Visitor();
    const { code } = await owner.holding(7);
    const piece = { dial: "salmao", number: 7, status: "held" };
    expect(await owner.open(code)).toMatchObject({ isOwner: true, reservation: piece });
    expect(await new Visitor().open(code)).toMatchObject({ isOwner: false, reservation: piece });
    expect(await owner.open("nao-existe")).toBeUndefined();
  });

  it("diz que venceu mesmo antes de alguém disputar a peça de novo", async () => {
    const owner = new Visitor();
    const { code } = await owner.holding(7);
    time += 10 * MINUTE;
    expect((await owner.open(code))?.reservation).toMatchObject({
      status: "expired",
      remaining: 0,
    });
  });
});

describe("pedido inválido", () => {
  it.each([
    [0, "salmao"],
    [51, "salmao"],
    [7.5, "salmao"],
    ["7", "salmao"],
    [7, "roxo"],
    [undefined, undefined],
  ])("número %s na cor %s responde 400", async (number, dial) => {
    const response = await new Visitor().hold(number, dial);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "invalid_request" });
  });

  it("cor inexistente na grade responde 400", async () => {
    const request = new Request(`${ORIGIN}/api/pieces?dial=roxo`);
    expect((await listPieces(request, services)).status).toBe(400);
  });

  it("de outra origem, ou sem origem, responde 403 e nada muda", async () => {
    const owner = new Visitor();
    const { code } = await owner.holding(7);
    for (const origin of ["https://outro.test", null]) {
      expect((await new Visitor().hold(8, "salmao", origin)).status).toBe(403);
      expect((await owner.confirm(code, origin)).status).toBe(403);
      expect((await owner.cancel(code, origin)).status).toBe(403);
    }
    expect((await owner.grid()).taken).toEqual([7]);
    expect(count(await byStatus("confirmed"))).toBe(0);
  });
});

describe("limite por endereço", () => {
  it("a décima primeira tentativa em 10 minutos espera, mesmo em paralelo", async () => {
    const address = "203.0.113.9";
    const responses = await Promise.all(
      NUMBERS.slice(0, 14).map((number) => new Visitor(address).hold(number)),
    );
    expect(statuses(responses)).toEqual([
      ...Array.from({ length: 10 }, () => 201),
      ...Array.from({ length: 4 }, () => 429),
    ]);
    const refused = responses.find(({ status }) => status === 429);
    expect(refused?.headers.get("Retry-After")).toBe("600");
    expect((await new Visitor("203.0.113.10").hold(40)).status).toBe(201);

    time += 10 * MINUTE;
    expect((await new Visitor(address).hold(41)).status).toBe(201);
  });

  it("guarda só o HMAC do endereço, apagado depois de 1 hora", async () => {
    await new Visitor("203.0.113.9").holding(7);
    const [saved] = await db.select().from(attempts);
    expect(saved?.addressHmac).toMatch(/^[\da-f]{64}$/);
    time += HOUR;
    await new Visitor().grid();
    expect(count(await db.select().from(attempts))).toBe(1);
    time += 1;
    await new Visitor().grid();
    expect(count(await db.select().from(attempts))).toBe(0);
  });
});

describe("cookie", () => {
  it("é aleatório, só do servidor, e o banco guarda apenas o hash", async () => {
    const visitor = new Visitor();
    const response = await visitor.hold(7);
    expect(response.headers.get("Set-Cookie")).toMatch(
      /^tercia_visitante=[\w-]{43}; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Lax; Secure$/,
    );
    const token = visitor.cookie?.split("=")[1] ?? "";
    const [saved] = await db.select().from(reservations);
    expect(saved?.visitorHash).toMatch(/^[\da-f]{64}$/);
    expect(JSON.stringify(saved)).not.toContain(token);
  });

  it("o código da reserva é sorteado e não vai para a grade de quem não reservou", async () => {
    const { code } = await new Visitor().holding(7);
    expect(code).toMatch(/^[\w-]{12}$/);
    expect(JSON.stringify(await new Visitor().grid())).not.toContain(code);
  });
});
