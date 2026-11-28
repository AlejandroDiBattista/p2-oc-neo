import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "file:local.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;

// SQLite en desarrollo; libSQL remota (Turso) en producción (sección 9).
const client = createClient({ url, authToken });

export const db = drizzle(client, { schema });

export * as schema from "./schema";
