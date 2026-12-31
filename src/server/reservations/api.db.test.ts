import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { DialId } from "@/domain/dial/dials";
import { connect } from "../db/client";
import { attempts, reservations } from "../db/schema";
import { createReservation, listPieces, type Services } from "./api";
import type { ErrorAnswer, PiecesAnswer, ReservationView } from "./contract";

const ORIGIN = "https://tercia.test";
const START = Date.parse("2026-12-31T13:00:00Z");
const SECOND = 1000;
const MINUTE = 60 * SECOND;

const { db, close } = connect(inject("databaseUrl"), 20);
let time = START;
const services: Services = { db, now: () => new Date(time) };

afterAll(close);

beforeEach(async () => {
  time = START;
  await db.execute(sql`truncate ${reservations}, ${attempts}`);
});

/** Uma pessoa: um navegador com o próprio cookie. */
class Visitor {
  cookie: string | undefined;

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
    const response = await createReservation(request, services);
    this.cookie = response.headers.get("Set-Cookie")?.split(";")[0] ?? this.cookie;
    return response;
  }

  /** Segura e devolve a reserva, para os testes que começam depois disso. */
  async holding(number: number, dial: DialId = "salmao") {
    const response = await this.hold(number, dial);
    expect(response.status).toBe(201);
    return (await response.json()) as ReservationView;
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
    await owner.holding(7);
    for (const origin of ["https://outro.test", null]) {
      expect((await new Visitor().hold(8, "salmao", origin)).status).toBe(403);
    }
    expect((await owner.grid()).taken).toEqual([7]);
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
