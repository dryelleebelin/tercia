import { DATABASE_URL } from "astro:env/server";
import { connect } from "./db/client";
import type { Services } from "./reservations/api";

/** O que as rotas precisam, criado uma vez por processo. */
export const services: Services = {
  db: connect(DATABASE_URL).db,
  now: () => new Date(),
};
