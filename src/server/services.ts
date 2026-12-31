import { ADDRESS_HMAC_KEY, DATABASE_URL } from "astro:env/server";
import { connect } from "./db/client";
import type { Services } from "./reservations/api";

/** O que as rotas precisam, criado uma vez por processo. */
export const services: Services = {
  db: connect(DATABASE_URL).db,
  addressKey: ADDRESS_HMAC_KEY,
  now: () => new Date(),
};
