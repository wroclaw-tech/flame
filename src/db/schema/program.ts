import { boolean, check, integer, pgTable, primaryKey, text, unique } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { formaStudiow, rodzajZajec, stopienStudiow } from "./enums";
import { wydzial } from "./wydzial";

export const kierunek = pgTable(
  "kierunek",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    wydzialId: integer().notNull().references(() => wydzial.id),
    nazwa: text().notNull(),
    skrot: text().notNull(),
  },
  (t) => [unique().on(t.wydzialId, t.skrot)],
);

export const planStudiow = pgTable("plan_studiow", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  kierunekId: integer().notNull().references(() => kierunek.id),
  stopien: stopienStudiow().notNull(),
  formaStudiow: formaStudiow().notNull(),
  obowiazujeOd: text().notNull(),
});

export const etap = pgTable(
  "etap",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    planStudiowId: integer()
      .notNull()
      .references(() => planStudiow.id, { onDelete: "cascade" }),
    numer: integer().notNull(),
  },
  (t) => [unique().on(t.planStudiowId, t.numer), check("etap_numer_check", sql`${t.numer} between 1 and 8`)],
);

export const kurs = pgTable("kurs", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  kod: text().notNull().unique(),
  nazwa: text().notNull(),
  punktyEcts: integer().notNull(),
  ogolny: boolean().notNull().default(false),
});

export const etapKurs = pgTable(
  "etap_kurs",
  {
    etapId: integer()
      .notNull()
      .references(() => etap.id, { onDelete: "cascade" }),
    kursId: integer()
      .notNull()
      .references(() => kurs.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.etapId, t.kursId] })],
);

export const formaZajec = pgTable(
  "forma_zajec",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    kursId: integer()
      .notNull()
      .references(() => kurs.id, { onDelete: "cascade" }),
    rodzaj: rodzajZajec().notNull(),
    liczbaGodzin: integer().notNull(),
  },
  (t) => [
    unique().on(t.kursId, t.rodzaj),
    check("forma_zajec_liczba_godzin_check", sql`${t.liczbaGodzin} > 0`),
  ],
);
