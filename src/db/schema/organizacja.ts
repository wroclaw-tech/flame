import { check, date, foreignKey, index, integer, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { rodzajSemestru, statusZgloszenia } from "./enums";
import { formaZajec, planStudiow } from "./program";
import { prowadzacy } from "./prowadzacy";

export const rokAkademicki = pgTable("rok_akademicki", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  oznaczenie: text().notNull().unique(),
  dataRozpoczecia: date().notNull(),
});

export const semestr = pgTable(
  "semestr",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    rokAkademickiId: integer()
      .notNull()
      .references(() => rokAkademicki.id, { onDelete: "cascade" }),
    rodzaj: rodzajSemestru().notNull(),
    terminPrzekazaniaPowierzen: date().notNull(),
  },
  (t) => [unique().on(t.rokAkademickiId, t.rodzaj)],
);

export const instancjaPlanu = pgTable("instancja_planu", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  planStudiowId: integer()
    .notNull()
    .references(() => planStudiow.id),
  semestrRozpoczeciaId: integer()
    .notNull()
    .references(() => semestr.id),
  oznaczenie: text().notNull(),
});

export const planPowierzen = pgTable(
  "plan_powierzen",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    instancjaPlanuId: integer()
      .notNull()
      .references(() => instancjaPlanu.id),
    semestrId: integer()
      .notNull()
      .references(() => semestr.id),
    dataZatwierdzenia: date(),
    dataPrzekazania: date(),
    przyczynaOpoznienia: text(),
  },
  (t) => [unique().on(t.instancjaPlanuId, t.semestrId), index().on(t.semestrId)],
);

export const zapotrzebowanie = pgTable(
  "zapotrzebowanie",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    planPowierzenId: integer()
      .notNull()
      .references(() => planPowierzen.id, { onDelete: "cascade" }),
    formaZajecId: integer()
      .notNull()
      .references(() => formaZajec.id),
    liczbaStudentow: integer().notNull(),
    rzeczywistaLiczbaGrup: integer(),
    notatka: text(),
  },
  (t) => [
    unique().on(t.planPowierzenId, t.formaZajecId),
    check("zapotrzebowanie_liczba_studentow_check", sql`${t.liczbaStudentow} >= 0`),
    check("zapotrzebowanie_rzeczywista_liczba_grup_check", sql`${t.rzeczywistaLiczbaGrup} >= 1`),
  ],
);

export const powierzenieZajec = pgTable(
  "powierzenie_zajec",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    zapotrzebowanieId: integer()
      .notNull()
      .references(() => zapotrzebowanie.id, { onDelete: "cascade" }),
    prowadzacyId: integer()
      .notNull()
      .references(() => prowadzacy.id),
    liczbaGodzin: integer().notNull(),
    notatka: text(),
    dataModyfikacji: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index().on(t.zapotrzebowanieId),
    index().on(t.prowadzacyId),
    check("powierzenie_zajec_liczba_godzin_check", sql`${t.liczbaGodzin} > 0`),
  ],
);

export const zgloszenieDorobieniaGrupy = pgTable(
  "zgloszenie_dorobienia_grupy",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    zapotrzebowanieId: integer().notNull(),
    dataZgloszenia: timestamp({ withTimezone: true }).notNull().defaultNow(),
    liczbaGrup: integer().notNull(),
    uzasadnienie: text().notNull(),
    status: statusZgloszenia().notNull().default("oczekujace"),
    odpowiedz: text(),
  },
  (t) => [
    foreignKey({
      name: "zgloszenie_dorobienia_grupy_zapotrzebowanie_fk",
      columns: [t.zapotrzebowanieId],
      foreignColumns: [zapotrzebowanie.id],
    }).onDelete("cascade"),
    index().on(t.zapotrzebowanieId),
    check("zgloszenie_dorobienia_grupy_liczba_grup_check", sql`${t.liczbaGrup} > 0`),
  ],
);
