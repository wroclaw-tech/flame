import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { podstawaZnizki, rodzajInnychGodzin, rodzajSemestru, rodzajZajec, rola, stanowisko } from "./enums";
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
  katedra: text(),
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

export const grupaPracownicza = pgTable(
  "grupa_pracownicza",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    nazwa: text().notNull().unique(),
    progZgodyPisemnej: integer().notNull(),
    minPensumPoZnizkach: numeric({ precision: 5, scale: 2 }).notNull(),
  },
  (t) => [
    check("grupa_pracownicza_prog_zgody_check", sql`${t.progZgodyPisemnej} >= 100`),
    check("grupa_pracownicza_min_pensum_check", sql`${t.minPensumPoZnizkach} between 0 and 100`),
  ],
);

export const normaPensum = pgTable(
  "norma_pensum",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    grupaPracowniczaId: integer()
      .notNull()
      .references(() => grupaPracownicza.id),
    stanowisko: stanowisko().notNull(),
    pensumBazowe: integer().notNull(),
    limitMaksymalny: integer().notNull(),
    limitZeZgodaProrektora: integer(),
  },
  (t) => [
    unique().on(t.grupaPracowniczaId, t.stanowisko),
    check("norma_pensum_pensum_bazowe_check", sql`${t.pensumBazowe} > 0`),
    check("norma_pensum_limit_maksymalny_check", sql`${t.limitMaksymalny} >= 100`),
    check("norma_pensum_limit_ze_zgoda_check", sql`${t.limitZeZgodaProrektora} > ${t.limitMaksymalny}`),
  ],
);

export const roczneRozliczeniePensum = pgTable(
  "roczne_rozliczenie_pensum",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    nauczycielAkademickiId: integer().notNull(),
    rokAkademickiId: integer().notNull(),
    normaPensumId: integer().notNull(),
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
      columns: [t.normaPensumId],
      foreignColumns: [normaPensum.id],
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
    index().on(t.roczneRozliczeniePensumId),
    check("znizka_pensum_liczba_godzin_check", sql`${t.liczbaGodzin} > 0`),
  ],
);

export const inneGodziny = pgTable(
  "inne_godziny",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    roczneRozliczeniePensumId: integer().notNull(),
    semestr: rodzajSemestru().notNull(),
    rodzaj: rodzajInnychGodzin().notNull(),
    opis: text(),
    liczbaGodzin: integer().notNull(),
  },
  (t) => [
    foreignKey({
      name: "inne_godziny_rozliczenie_fk",
      columns: [t.roczneRozliczeniePensumId],
      foreignColumns: [roczneRozliczeniePensum.id],
    }).onDelete("cascade"),
    index().on(t.roczneRozliczeniePensumId),
    check("inne_godziny_liczba_godzin_check", sql`${t.liczbaGodzin} > 0`),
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
  (t) => [primaryKey({ columns: [t.prowadzacyId, t.kursId] }), index().on(t.kursId)],
);

export const kontoUzytkownika = pgTable(
  "konto_uzytkownika",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    login: text().notNull().unique(),
    adresEmail: text().unique(),
    role: rola().array().notNull(),
    aktywne: boolean().notNull().default(true),
    prowadzacyId: integer()
      .unique()
      .references(() => prowadzacy.id),
    wydzialId: integer().references(() => wydzial.id),
  },
  (t) => [check("konto_uzytkownika_role_check", sql`cardinality(${t.role}) >= 1`)],
);
