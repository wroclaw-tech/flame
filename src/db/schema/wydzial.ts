import { integer, pgTable, text } from "drizzle-orm/pg-core";

export const wydzial = pgTable("wydzial", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  nazwa: text().notNull(),
  skrot: text().notNull().unique(),
});
