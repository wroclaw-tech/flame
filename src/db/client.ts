import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalne = globalThis as unknown as { klientBazy?: postgres.Sql };

export const client = globalne.klientBazy ?? postgres(process.env.DATABASE_URL!, { onnotice: () => {} });
if (process.env.NODE_ENV !== "production") globalne.klientBazy = client;

export const db = drizzle(client, { schema, casing: "snake_case" });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
