import {
  boolean,
  check,
  date,
  foreignKey,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {
  kanalOdpowiedzi,
  rodzajOdpowiedzi,
  rodzajZajec,
  sposobRozwiazania,
  statusPropozycji,
  zadanieZmiany,
} from "./enums";
import { powierzenieZajec, semestr } from "./organizacja";
import { prowadzacy } from "./prowadzacy";

export const propozycjaPrzydzialu = pgTable(
  "propozycja_przydzialu",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    prowadzacyId: integer()
      .notNull()
      .references(() => prowadzacy.id),
    semestrId: integer()
      .notNull()
      .references(() => semestr.id),
  },
  (t) => [unique().on(t.prowadzacyId, t.semestrId)],
);

export const wersjaPropozycji = pgTable(
  "wersja_propozycji",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    propozycjaPrzydzialuId: integer().notNull(),
    numer: integer().notNull(),
    dataWyslania: timestamp({ withTimezone: true }).notNull(),
    terminOdpowiedzi: date().notNull(),
    status: statusPropozycji().notNull().default("wyslana"),
    dataAkceptacji: date(),
    dodatkowaInformacja: text(),
  },
  (t) => [
    foreignKey({
      name: "wersja_propozycji_propozycja_fk",
      columns: [t.propozycjaPrzydzialuId],
      foreignColumns: [propozycjaPrzydzialu.id],
    }).onDelete("cascade"),
    unique().on(t.propozycjaPrzydzialuId, t.numer),
    check("wersja_propozycji_numer_check", sql`${t.numer} >= 1`),
  ],
);

export const pozycjaPropozycji = pgTable(
  "pozycja_propozycji",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    wersjaPropozycjiId: integer()
      .notNull()
      .references(() => wersjaPropozycji.id, { onDelete: "cascade" }),
    powierzenieZajecId: integer().references(() => powierzenieZajec.id, { onDelete: "set null" }),
    kodKursu: text().notNull(),
    nazwaKursu: text().notNull(),
    forma: rodzajZajec().notNull(),
    liczbaGodzin: integer().notNull(),
  },
  (t) => [check("pozycja_propozycji_liczba_godzin_check", sql`${t.liczbaGodzin} > 0`)],
);

export const odpowiedzProwadzacego = pgTable(
  "odpowiedz_prowadzacego",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    wersjaPropozycjiId: integer().notNull(),
    dataOtrzymania: timestamp({ withTimezone: true }).notNull(),
    kanal: kanalOdpowiedzi().notNull(),
    rodzaj: rodzajOdpowiedzi(),
    tresc: text(),
    zgodaNaPrzekroczenie: boolean().notNull().default(false),
  },
  (t) => [
    foreignKey({
      name: "odpowiedz_prowadzacego_wersja_fk",
      columns: [t.wersjaPropozycjiId],
      foreignColumns: [wersjaPropozycji.id],
    }),
  ],
);

export const uwagaDoPozycji = pgTable(
  "uwaga_do_pozycji",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    odpowiedzProwadzacegoId: integer().notNull(),
    pozycjaPropozycjiId: integer()
      .notNull()
      .references(() => pozycjaPropozycji.id),
    zadanie: zadanieZmiany().notNull(),
  },
  (t) => [
    foreignKey({
      name: "uwaga_do_pozycji_odpowiedz_fk",
      columns: [t.odpowiedzProwadzacegoId],
      foreignColumns: [odpowiedzProwadzacego.id],
    }).onDelete("cascade"),
  ],
);

export const analizaAi = pgTable(
  "analiza_ai",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    odpowiedzProwadzacegoId: integer().notNull().unique(),
    rozpoznanyRodzaj: rodzajOdpowiedzi().notNull(),
    pewnosc: numeric({ precision: 3, scale: 2 }).notNull(),
    wymagaWeryfikacji: boolean().notNull(),
    zweryfikowana: boolean().notNull().default(false),
  },
  (t) => [
    foreignKey({
      name: "analiza_ai_odpowiedz_fk",
      columns: [t.odpowiedzProwadzacegoId],
      foreignColumns: [odpowiedzProwadzacego.id],
    }).onDelete("cascade"),
    check("analiza_ai_pewnosc_check", sql`${t.pewnosc} between 0 and 1`),
  ],
);

export const analizaAiPozycja = pgTable(
  "analiza_ai_pozycja",
  {
    analizaAiId: integer()
      .notNull()
      .references(() => analizaAi.id, { onDelete: "cascade" }),
    pozycjaPropozycjiId: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.analizaAiId, t.pozycjaPropozycjiId] }),
    foreignKey({
      name: "analiza_ai_pozycja_pozycja_fk",
      columns: [t.pozycjaPropozycjiId],
      foreignColumns: [pozycjaPropozycji.id],
    }),
  ],
);

export const rozwiazanieUwagi = pgTable(
  "rozwiazanie_uwagi",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    odpowiedzProwadzacegoId: integer().notNull().unique(),
    dataRozwiazania: timestamp({ withTimezone: true }).notNull(),
    sposob: sposobRozwiazania().notNull(),
    uzasadnienie: text(),
    wersjaPropozycjiId: integer()
      .unique()
      .references(() => wersjaPropozycji.id),
  },
  (t) => [
    foreignKey({
      name: "rozwiazanie_uwagi_odpowiedz_fk",
      columns: [t.odpowiedzProwadzacegoId],
      foreignColumns: [odpowiedzProwadzacego.id],
    }),
  ],
);
