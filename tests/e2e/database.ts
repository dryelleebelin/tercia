/**
 * O banco dos testes de navegador: separado do de desenvolvimento e só nesta máquina ou na da CI.
 * O servidor do Playwright recebe o mesmo endereço em `playwright.config.ts`.
 */
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { connect } from "../../src/server/db/client";

export const DATABASE_URL = "postgresql://tercia:tercia@localhost:5433/tercia_e2e";

export default async function prepare() {
  const url = new URL(DATABASE_URL);
  const name = url.pathname.slice(1);
  url.pathname = "/tercia";
  const admin = new Client({ connectionString: url.href });
  await admin.connect();
  const { rowCount } = await admin.query("select 1 from pg_database where datname = $1", [name]);
  if (!rowCount) await admin.query(`create database ${name}`);
  await admin.end();

  const { db, close } = connect(DATABASE_URL, 1);
  await migrate(db, { migrationsFolder: "src/server/db/migrations" });
  await close();
}
