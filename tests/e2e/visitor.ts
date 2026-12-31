/** Cada teste tem peças só dele e o próprio endereço de rede, porque o banco é um só. */
import { test as base } from "@playwright/test";
import { Client } from "pg";
import { DIAL_IDS, DIALS, type DialId } from "../../src/domain/dial/dials";
import { DATABASE_URL } from "./database";

const PER_PROJECT = 8;

export interface Pieces {
  readonly dial: DialId;
  readonly dialName: string;
  /** Números vizinhos, livres no começo do teste. */
  readonly numbers: readonly [number, number];
  /** Faz o prazo da reserva de um número acabar daqui a tantos segundos. */
  expireIn(number: number, seconds: number): Promise<void>;
}

const randomAddress = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}`;

/** Recebe de 0 a 15: qual dos pares de peças é o deste teste. */
export const test = base.extend<{ slot: number; pieces: Pieces; address: string }>({
  slot: [0, { option: true }],
  // O Playwright exige o primeiro argumento desestruturado, mesmo vazio.
  // eslint-disable-next-line no-empty-pattern
  address: async ({}, use) => use(randomAddress()),
  extraHTTPHeaders: async ({ address }, use) => use({ "X-Forwarded-For": address }),
  pieces: async ({ slot }, use, info) => {
    const project = info.config.projects.findIndex(({ name }) => name === info.project.name);
    const dial = DIAL_IDS[slot % DIAL_IDS.length] ?? "salmao";
    const first = project * PER_PROJECT + Math.floor(slot / DIAL_IDS.length) * 2 + 1;
    const numbers = [first, first + 1] as const;

    const client = new Client({ connectionString: DATABASE_URL });
    await client.connect();
    const mine = "piece_id in (select id from pieces where dial = $1 and number = any($2))";
    const free = () => client.query(`delete from reservations where ${mine}`, [dial, [...numbers]]);
    await free();
    await use({
      dial,
      dialName: DIALS[dial].name,
      numbers,
      async expireIn(number, seconds) {
        await client.query(
          `update reservations set expires_at = now() + make_interval(secs => $3) where ${mine}`,
          [dial, [number], seconds],
        );
      },
    });
    await free();
    await client.end();
  },
});

export { expect } from "@playwright/test";
export { randomAddress };
