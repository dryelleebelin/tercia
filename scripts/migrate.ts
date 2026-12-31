/** Aplica as migrações que faltam no banco de DATABASE_URL: `npm run db:migrate`. */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Defina DATABASE_URL no arquivo .env. Os nomes estão em .env.example.");

const db = drizzle(url);
await migrate(db, { migrationsFolder: "src/server/db/migrations" });
await db.$client.end();
console.log("Banco em dia.");
