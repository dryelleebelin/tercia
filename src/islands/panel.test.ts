import { describe, expect, it } from "vitest";
import type { ErrorAnswer, ReservationView } from "@/server/reservations/contract";
import { countdown, initialPanel, reduce, type Panel, type PanelEvent } from "./panel";

const MINUTE = 60_000;
const view = (number: number, extra: Partial<ReservationView> = {}): ReservationView => ({
  code: `codigo-${number}`,
  dial: "salmao",
  number,
  status: "held",
  expiresAt: "2026-12-31T13:10:00.000Z",
  remaining: 10 * MINUTE,
  ...extra,
});
const run = (...events: PanelEvent[]): Panel => events.reduce(reduce, initialPanel("salmao"));
const loaded = (taken: number[], mine: ReservationView | null = null, at = 0): PanelEvent => ({
  type: "loaded",
  answer: { dial: "salmao", taken, mine },
  at,
});
const taken = (numbers: number[]): ErrorAnswer => ({
  error: "taken",
  message: "O 07 acabou de ser reservado.",
  taken: numbers,
});

describe("contagem", () => {
  it.each([
    [10 * MINUTE, "10:00"],
    [10 * MINUTE - 1, "10:00"],
    [9 * MINUTE + 41_000, "9:41"],
    [1, "0:01"],
    [0, "0:00"],
    [-500, "0:00"],
  ])("%d ms aparece como %s", (milliseconds, text) => {
    expect(countdown(milliseconds)).toBe(text);
  });
});

describe("grade", () => {
  it("começa carregando, e guarda os ocupados quando chegam", () => {
    expect(run().taken).toBeNull();
    expect(run(loaded([3, 7])).taken).toEqual([3, 7]);
  });

  it("falha na primeira carga pede nova tentativa; depois disso, a grade antiga fica", () => {
    expect(run({ type: "loadFailed" })).toMatchObject({ taken: null, failed: true });
    expect(run(loaded([3]), { type: "loadFailed" })).toMatchObject({ taken: [3], failed: false });
  });

  it("trocar de cor recarrega os números e mantém a reserva da pessoa", () => {
    const panel = run(loaded([7], view(7)), { type: "dial", dial: "ceu" });
    expect(panel).toMatchObject({ dial: "ceu", taken: null, mine: { number: 7 } });
  });

  it("resposta de uma cor que já não é a escolhida é ignorada", () => {
    const panel = run({ type: "dial", dial: "ceu" }, loaded([7]));
    expect(panel.taken).toBeNull();
  });
});

describe("segurar um número", () => {
  it("prende o número e conta a partir de agora", () => {
    const panel = run(loaded([3]), { type: "held", view: view(7), at: 1000 });
    expect(panel.taken).toEqual([3, 7]);
    expect(panel.mine).toMatchObject({ number: 7, deadline: 1000 + 10 * MINUTE });
    expect(panel.notice).toEqual({
      kind: "done",
      text: "O 07 está com você por 10 minutos. Confirme para garantir.",
    });
  });

  it("trocar solta o anterior na grade e diz isso", () => {
    const panel = run(loaded([7], view(7)), { type: "held", view: view(8), at: 0 });
    expect(panel.taken).toEqual([8]);
    expect(panel.notice?.text).toBe(
      "Você trocou o 07 pelo 08, que está com você por 10 minutos. Confirme para garantir.",
    );
  });

  it("perder a disputa atualiza a grade e destaca o livre mais próximo", () => {
    const panel = run(loaded([]), { type: "refused", answer: taken([6, 7]), number: 7 });
    expect(panel).toMatchObject({ taken: [6, 7], suggestion: 8 });
    expect(panel.notice).toEqual({
      kind: "problem",
      text: "O 07 acabou de ser reservado. O livre mais próximo é o 08.",
    });
  });

  it("perder a disputa pelo último número não sugere nada", () => {
    const all = Array.from({ length: 50 }, (_, i) => i + 1);
    const panel = run(loaded([]), { type: "refused", answer: taken(all), number: 7 });
    expect(panel).toMatchObject({
      suggestion: null,
      notice: { text: "O 07 acabou de ser reservado." },
    });
  });

  it("o destaque sai quando o número sugerido deixa de estar livre", () => {
    const lost: PanelEvent = { type: "refused", answer: taken([7]), number: 7 };
    expect(run(loaded([]), lost, loaded([7])).suggestion).toBe(6);
    expect(run(loaded([]), lost, loaded([6, 7])).suggestion).toBeNull();
  });
});

describe("a reserva da pessoa", () => {
  const confirmed = view(7, { status: "confirmed", remaining: 24 * 60 * MINUTE });

  it("confirmar guarda o novo prazo", () => {
    const panel = run(loaded([7], view(7)), { type: "confirmed", view: confirmed, at: 0 });
    expect(panel.mine).toMatchObject({ status: "confirmed", deadline: 24 * 60 * MINUTE });
    expect(panel.notice?.text).toBe("Reserva confirmada. O 07 já está gravado na sua peça.");
  });

  it("cancelar devolve o número à grade", () => {
    const panel = run(loaded([3, 7], confirmed), { type: "canceled" });
    expect(panel).toMatchObject({ mine: null, taken: [3] });
    expect(panel.notice?.text).toBe("O 07 voltou para a série.");
  });

  it("quando vence, avisa e solta", () => {
    const panel = run(loaded([7], view(7)), { type: "expired" });
    expect(panel).toMatchObject({ mine: null, taken: [], notice: { kind: "problem" } });
    expect(panel.notice?.text).toBe("O prazo acabou e o 07 voltou para a série.");
  });

  it("vencida no servidor antes da página perceber, também avisa", () => {
    expect(run(loaded([7], view(7)), loaded([])).notice?.text).toBe(
      "O prazo acabou e o 07 voltou para a série.",
    );
  });

  it("confirmar tarde demais solta a reserva com a explicação do servidor", () => {
    const answer = { error: "expired", message: "O prazo acabou." } as const;
    const panel = run(loaded([7], view(7)), { type: "refused", answer });
    expect(panel).toMatchObject({ mine: null, notice: { text: "O prazo acabou." } });
  });

  it("servidor fora do ar não solta nada", () => {
    const answer = { error: "unavailable", message: "Fora do ar." } as const;
    const panel = run(loaded([7], view(7)), { type: "refused", answer });
    expect(panel).toMatchObject({ mine: { number: 7 }, taken: [7] });
  });
});

it("enquanto um pedido corre, o painel sabe qual é", () => {
  const asked = run(loaded([]), { type: "asked", what: 7 });
  expect(asked.pending).toBe(7);
  expect(reduce(asked, { type: "held", view: view(7), at: 0 }).pending).toBeNull();
});
