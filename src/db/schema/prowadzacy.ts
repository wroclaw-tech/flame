import {
  boolean,
  check,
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
import { grupaPracownicza, podstawaZnizki, rodzajZajec, rola, stanowisko } from "./enums";
import { kurs } from "./program";
import { rokAkademicki, semestr } from "./organizacja";
import { wydzial } from "./wydzial";

export const prowadzacy = pgTable("prowadzacy", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  wydzialId: integer()
    .notNull()
    .references(() => wydzial.id),
  tytul: text(),
  imie: text().notNull(),
  nazwisko: text().notNull(),
  adresEmail: text().notNull().unique(),
});

export const nauczycielAkademicki = pgTable("nauczyciel_akademicki", {
  prowadzacyId: integer()
    .primaryKey()
    .references(() => prowadzacy.id, { onDelete: "cascade" }),
  numerPracownika: text().notNull().unique(),
});

export const ekspertZewnetrzny = pgTable("ekspert_zewnetrzny", {
  prowadzacyId: integer()
    .primaryKey()
    .references(() => prowadzacy.id, { onDelete: "cascade" }),
  numerUmowy: text(),
});

export const normaPensum = pgTable(
  "norma_pensum",
  {
    grupaPracownicza: grupaPracownicza().notNull(),
    stanowisko: stanowisko().notNull(),
    pensumEtatowe: integer().notNull(),
    progZgodyProcent: integer().notNull(),
    limitMaksProcent: integer().notNull(),
    minPensumPoZnizkachProcent: numeric({ precision: 5, scale: 2 }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.grupaPracownicza, t.stanowisko] })],
);

export const roczneRozliczeniePensum = pgTable(
  "roczne_rozliczenie_pensum",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    nauczycielAkademickiId: integer().notNull(),
    rokAkademickiId: integer().notNull(),
    grupaPracownicza: grupaPracownicza().notNull(),
    stanowisko: stanowisko().notNull(),
    wymiarEtatu: numeric({ precision: 3, scale: 2 }).notNull(),
    zgodaProrektora: boolean().notNull().default(false),
  },
  (t) => [
    unique("roczne_rozliczenie_pensum_nauczyciel_rok_unique").on(t.nauczycielAkademickiId, t.rokAkademickiId),
    foreignKey({
      name: "roczne_rozliczenie_pensum_nauczyciel_fk",
      columns: [t.nauczycielAkademickiId],
      foreignColumns: [nauczycielAkademicki.prowadzacyId],
    }),
    foreignKey({
      name: "roczne_rozliczenie_pensum_rok_fk",
      columns: [t.rokAkademickiId],
      foreignColumns: [rokAkademicki.id],
    }),
    foreignKey({
      name: "roczne_rozliczenie_pensum_norma_fk",
      columns: [t.grupaPracownicza, t.stanowisko],
      foreignColumns: [normaPensum.grupaPracownicza, normaPensum.stanowisko],
    }),
    check("roczne_rozliczenie_pensum_wymiar_etatu_check", sql`${t.wymiarEtatu} > 0 and ${t.wymiarEtatu} <= 1`),
  ],
);

export const znizkaPensum = pgTable(
  "znizka_pensum",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    roczneRozliczeniePensumId: integer().notNull(),
    podstawa: podstawaZnizki().notNull(),
    opis: text(),
    liczbaGodzin: integer().notNull(),
  },
  (t) => [
    foreignKey({
      name: "znizka_pensum_rozliczenie_fk",
      columns: [t.roczneRozliczeniePensumId],
      foreignColumns: [roczneRozliczeniePensum.id],
    }).onDelete("cascade"),
    check("znizka_pensum_liczba_godzin_check", sql`${t.liczbaGodzin} > 0`),
  ],
);

export const preferencjaProwadzacego = pgTable("preferencja_prowadzacego", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  prowadzacyId: integer()
    .notNull()
    .references(() => prowadzacy.id),
  semestrId: integer()
    .notNull()
    .references(() => semestr.id),
  kursId: integer().references(() => kurs.id),
  preferowanaForma: rodzajZajec(),
  opisDostepnosci: text(),
  dataZgloszenia: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const kompetencja = pgTable(
  "kompetencja",
  {
    prowadzacyId: integer()
      .notNull()
      .references(() => prowadzacy.id),
    kursId: integer()
      .notNull()
      .references(() => kurs.id),
  },
  (t) => [primaryKey({ columns: [t.prowadzacyId, t.kursId] })],
);

export const kontoUzytkownika = pgTable(
  "konto_uzytkownika",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    login: text().notNull().unique(),
    role: rola().array().notNull(),
    aktywne: boolean().notNull().default(true),
    prowadzacyId: integer()
      .unique()
      .references(() => prowadzacy.id),
  },
  (t) => [check("konto_uzytkownika_role_check", sql`cardinality(${t.role}) >= 1`)],
);
