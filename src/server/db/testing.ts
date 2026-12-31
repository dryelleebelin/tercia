/**
 * Banco descartável para os testes: um por rodada, criado no PostgreSQL local ou no da CI e apagado
 * no fim. Nada do banco de desenvolvimento é tocado.
 */
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import type { TestProject } from "vitest/node";
import { connect } from "./client";

const LOCAL = "postgresql://tercia:tercia@localhost:5433/tercia";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const admin = new Client({ connectionString: process.env.DATABASE_URL ?? LOCAL });
  await admin.connect();
  const name = `tercia_teste_${process.pid}`;
  await admin.query(`create database ${name}`);

  const url = new URL(process.env.DATABASE_URL ?? LOCAL);
  url.pathname = `/${name}`;
  const { db, close } = connect(url.href, 1);
  await migrate(db, { migrationsFolder: "src/server/db/migrations" });
  await close();
  project.provide("databaseUrl", url.href);

  return async () => {
    await admin.query(`drop database ${name} with (force)`);
    await admin.end();
  };
}
