import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

export type Database = NodePgDatabase;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export function connect(connectionString: string, max = 5) {
  const pool = new Pool({ connectionString, max, idleTimeoutMillis: 5000 });
  // Conexão ociosa que cai não pode derrubar o servidor. A próxima consulta abre outra.
  pool.on("error", (error) => console.error("Conexão ociosa com o banco caiu:", error.message));
  return { db: drizzle({ client: pool }), close: () => pool.end() };
}
