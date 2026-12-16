import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { rodzajWiadomosci, statusWiadomosci } from "./enums";
import { semestr } from "./organizacja";
import { wersjaPropozycji } from "./propozycje";
import { kontoUzytkownika, prowadzacy } from "./prowadzacy";
import { wydzial } from "./wydzial";

export const wiadomosc = pgTable(
  "wiadomosc",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    wydzialId: integer().references(() => wydzial.id),
    prowadzacyId: integer().references(() => prowadzacy.id, { onDelete: "set null" }),
    semestrId: integer().references(() => semestr.id),
    wersjaPropozycjiId: integer().references(() => wersjaPropozycji.id, { onDelete: "set null" }),
    rodzaj: rodzajWiadomosci().notNull(),
    adresat: text().notNull(),
    temat: text().notNull(),
    tresc: text().notNull(),
    status: statusWiadomosci().notNull().default("oczekuje"),
    blad: text(),
    utworzono: timestamp({ withTimezone: true }).notNull().defaultNow(),
    wyslano: timestamp({ withTimezone: true }),
  },
  (t) => [index().on(t.wydzialId, t.utworzono)],
);

export const zdarzenie = pgTable(
  "zdarzenie",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    data: timestamp({ withTimezone: true }).notNull().defaultNow(),
    kontoId: integer().references(() => kontoUzytkownika.id, { onDelete: "set null" }),
    wydzialId: integer().references(() => wydzial.id),
    kto: text().notNull(),
    akcja: text().notNull(),
    opis: text().notNull(),
  },
  (t) => [index().on(t.wydzialId, t.data)],
);
