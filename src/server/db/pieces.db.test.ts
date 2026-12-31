import { afterAll, expect, inject, it } from "vitest";
import { DIAL_IDS } from "@/domain/dial/dials";
import { NUMBERS } from "@/domain/reservation/edition";
import { connect } from "./client";
import { pieces } from "./schema";

const { db, close } = connect(inject("databaseUrl"));
afterAll(close);

it("a série tem 50 números de cada uma das quatro cores", async () => {
  const all = await db.select().from(pieces);
  expect(all).toHaveLength(200);
  for (const dial of DIAL_IDS) {
    const numbers = all.filter((piece) => piece.dial === dial).map(({ number }) => number);
    expect(numbers.sort((a, b) => a - b)).toEqual(NUMBERS);
  }
});
