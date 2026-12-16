"use server";

import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@/db/client";
import {
  ekspertZewnetrzny,
  inneGodziny,
  kompetencja,
  nauczycielAkademicki,
  normaPensum,
  preferencjaProwadzacego,
  prowadzacy,
  roczneRozliczeniePensum,
  znizkaPensum,
} from "@/db/schema";
import { osoba } from "@/lib/format";
import { akcja } from "../akcja";
import { BladReguly } from "../blad";
import { sprawdzLimity } from "../reguly";

const ODP = ["osobaDokonujacaPowierzen" as const];
const id = z.number().int();

async function zWydzialu(tx: Tx, prowadzacyId: number, wydzialId: number) {
  const [p] = await tx.select().from(prowadzacy).where(eq(prowadzacy.id, prowadzacyId)).for("update");
  if (!p) throw new BladReguly("Nie ma takiego prowadzącego.");
  if (p.wydzialId !== wydzialId) throw new BladReguly("Możesz zmieniać tylko dane osób ze swojego wydziału.");
  return p;
}

export const zapiszProwadzacego = akcja(
  z.object({
    id: id.optional(),
    tytul: z.string().trim().max(60),
    imie: z.string().trim().min(1, "Podaj imię").max(100),
    nazwisko: z.string().trim().min(1, "Podaj nazwisko").max(100),
    adresEmail: z.email("Podaj poprawny adres e-mail").max(200),
    katedra: z.string().trim().max(100),
    rodzaj: z.enum(["nauczyciel", "ekspert"]),
    numer: z.string().trim().max(60),
  }),
  ODP,
  async ({ id: prowadzacyId, rodzaj, numer, ...dane }, { tx, wydzialId, zapisz }) => {
    const wartosci = {
      ...dane,
      tytul: dane.tytul || null,
      katedra: dane.katedra || null,
      adresEmail: dane.adresEmail.toLowerCase(),
    };
    const [zajety] = await tx
      .select({ id: prowadzacy.id })
      .from(prowadzacy)
      .where(sql`lower(${prowadzacy.adresEmail}) = ${wartosci.adresEmail}`);
    if (zajety && zajety.id !== prowadzacyId) throw new BladReguly("Inna osoba ma już ten adres e-mail.");
    if (rodzaj === "nauczyciel" && !numer) throw new BladReguly("Podaj numer pracownika.");

    let nowyId = prowadzacyId;
    if (prowadzacyId) {
      await zWydzialu(tx, prowadzacyId, wydzialId);
      await tx.update(prowadzacy).set(wartosci).where(eq(prowadzacy.id, prowadzacyId));
    } else {
      const [p] = await tx.insert(prowadzacy).values({ ...wartosci, wydzialId }).returning();
      nowyId = p!.id;
    }
    if (rodzaj === "nauczyciel") {
      const [inny] = await tx.select().from(nauczycielAkademicki).where(eq(nauczycielAkademicki.numerPracownika, numer));
      if (inny && inny.prowadzacyId !== nowyId) throw new BladReguly("Inna osoba ma już ten numer pracownika.");
      await tx.delete(ekspertZewnetrzny).where(eq(ekspertZewnetrzny.prowadzacyId, nowyId!));
      await tx
        .insert(nauczycielAkademicki)
        .values({ prowadzacyId: nowyId!, numerPracownika: numer })
        .onConflictDoUpdate({ target: nauczycielAkademicki.prowadzacyId, set: { numerPracownika: numer } });
    } else {
      const [r] = await tx
        .select({ id: roczneRozliczeniePensum.id })
        .from(roczneRozliczeniePensum)
        .where(eq(roczneRozliczeniePensum.nauczycielAkademickiId, nowyId!))
        .limit(1);
      if (r) throw new BladReguly("Ta osoba ma rozliczenia pensum, więc musi pozostać nauczycielem akademickim.");
      await tx.delete(nauczycielAkademicki).where(eq(nauczycielAkademicki.prowadzacyId, nowyId!));
      await tx
        .insert(ekspertZewnetrzny)
        .values({ prowadzacyId: nowyId!, numerUmowy: numer || null })
        .onConflictDoUpdate({ target: ekspertZewnetrzny.prowadzacyId, set: { numerUmowy: numer || null } });
    }
    await zapisz("Prowadzący", `${prowadzacyId ? "Zmieniono dane" : "Dodano"}: ${osoba(wartosci)}`);
    return { dane: nowyId!, komunikat: "Dane prowadzącego zostały zapisane" };
  },
);

export const usunProwadzacego = akcja(z.object({ id }), ODP, async ({ id: prowadzacyId }, { tx, wydzialId, zapisz }) => {
  const p = await zWydzialu(tx, prowadzacyId, wydzialId);
  const [uzycie] = await tx.execute<{ jest: boolean }>(sql`
    select exists (select 1 from powierzenie_zajec where prowadzacy_id = ${prowadzacyId})
      or exists (select 1 from wersja_propozycji where prowadzacy_id = ${prowadzacyId})
      or exists (select 1 from roczne_rozliczenie_pensum where nauczyciel_akademicki_id = ${prowadzacyId})
      or exists (select 1 from konto_uzytkownika where prowadzacy_id = ${prowadzacyId}) as jest
  `);
  if (uzycie!.jest) {
    throw new BladReguly("Nie można usunąć osoby, która ma powierzenia, propozycje, rozliczenia pensum albo konto.");
  }
  await tx.delete(preferencjaProwadzacego).where(eq(preferencjaProwadzacego.prowadzacyId, prowadzacyId));
  await tx.delete(kompetencja).where(eq(kompetencja.prowadzacyId, prowadzacyId));
  await tx.delete(prowadzacy).where(eq(prowadzacy.id, prowadzacyId));
  await zapisz("Prowadzący", `Usunięto: ${osoba(p)}`);
  return { komunikat: "Prowadzący został usunięty" };
});

const liczbaGodzin = z.number("Podaj liczbę godzin").int("Godziny muszą być liczbą całkowitą").min(1, "Godziny muszą być większe od 0").max(2000);

export const zapiszRozliczenie = akcja(
  z.object({
    prowadzacyId: id,
    rokId: id,
    normaPensumId: id,
    wymiarEtatu: z.number("Podaj wymiar etatu").gt(0, "Wymiar etatu musi być większy od 0").max(1, "Wymiar etatu nie może przekraczać 1"),
    zgodaProrektora: z.boolean(),
    znizki: z
      .array(
        z.object({
          podstawa: z.enum(["pelnionaFunkcja", "osiagnieciaNaukowe", "wazneZadaniaUczelni", "inna"]),
          opis: z.string().trim().max(500),
          liczbaGodzin,
        }),
      )
      .max(20),
    inne: z
      .array(
        z.object({
          semestr: z.enum(["zimowy", "letni"]),
          rodzaj: z.enum(["pracaDyplomowa", "opiekaNadDoktorantami", "inne"]),
          opis: z.string().trim().max(500),
          liczbaGodzin,
        }),
      )
      .max(50),
  }),
  ODP,
  async ({ prowadzacyId, rokId, znizki, inne, ...dane }, { tx, wydzialId, zapisz }) => {
    const p = await zWydzialu(tx, prowadzacyId, wydzialId);
    const [nauczyciel] = await tx.select().from(nauczycielAkademicki).where(eq(nauczycielAkademicki.prowadzacyId, prowadzacyId));
    if (!nauczyciel) throw new BladReguly("Pensum mają tylko nauczyciele akademiccy.");
    const [norma] = await tx.select().from(normaPensum).where(eq(normaPensum.id, dane.normaPensumId));
    if (!norma) throw new BladReguly("Wybierz grupę pracowniczą i stanowisko.");
    if (dane.zgodaProrektora && !norma.limitZeZgodaProrektora) {
      throw new BladReguly("Zgoda prorektora na wyższy limit dotyczy tylko grupy badawczo-dydaktycznej (RB6).");
    }
    const wartosci = { ...dane, wymiarEtatu: dane.wymiarEtatu.toFixed(2) };
    const [r] = await tx
      .insert(roczneRozliczeniePensum)
      .values({ nauczycielAkademickiId: prowadzacyId, rokAkademickiId: rokId, ...wartosci })
      .onConflictDoUpdate({
        target: [roczneRozliczeniePensum.nauczycielAkademickiId, roczneRozliczeniePensum.rokAkademickiId],
        set: wartosci,
      })
      .returning();
    const klucz = { roczneRozliczeniePensumId: r!.id };
    await tx.delete(znizkaPensum).where(eq(znizkaPensum.roczneRozliczeniePensumId, r!.id));
    await tx.delete(inneGodziny).where(eq(inneGodziny.roczneRozliczeniePensumId, r!.id));
    if (znizki.length) await tx.insert(znizkaPensum).values(znizki.map((x) => ({ ...x, opis: x.opis || null, ...klucz })));
    if (inne.length) await tx.insert(inneGodziny).values(inne.map((x) => ({ ...x, opis: x.opis || null, ...klucz })));
    await sprawdzLimity(tx, rokId, [prowadzacyId]);
    await zapisz("Rozliczenie pensum", osoba(p));
    return { komunikat: "Rozliczenie pensum zostało zapisane" };
  },
);

export const zapiszKompetencje = akcja(
  z.object({ prowadzacyId: id, kursy: z.array(id).max(1000) }),
  ODP,
  async ({ prowadzacyId, kursy }, { tx, wydzialId, zapisz }) => {
    const p = await zWydzialu(tx, prowadzacyId, wydzialId);
    await tx
      .delete(kompetencja)
      .where(and(eq(kompetencja.prowadzacyId, prowadzacyId), kursy.length ? notInArray(kompetencja.kursId, kursy) : undefined));
    if (kursy.length) {
      await tx.insert(kompetencja).values(kursy.map((kursId) => ({ prowadzacyId, kursId }))).onConflictDoNothing();
    }
    await zapisz("Kompetencje", `${osoba(p)}: kursy: ${kursy.length}`);
    return { komunikat: "Lista kursów została zapisana" };
  },
);

export const zapiszPreferencje = akcja(
  z.object({
    prowadzacyId: id,
    semestrId: id,
    preferencje: z
      .array(
        z.object({
          kursId: id.nullable(),
          forma: z.enum(["W", "C", "L", "P", "S"]).nullable(),
          opis: z.string().trim().max(1000),
        }),
      )
      .max(30),
  }),
  ["prowadzacy", "osobaDokonujacaPowierzen"],
  async ({ prowadzacyId, semestrId, preferencje }, { tx, konto, zapisz }) => {
    if (konto.prowadzacyId !== prowadzacyId) {
      if (!konto.role.includes("osobaDokonujacaPowierzen") || !konto.wydzialId) {
        throw new BladReguly("Możesz zgłosić tylko własne preferencje.");
      }
      await zWydzialu(tx, prowadzacyId, konto.wydzialId);
    }
    if (preferencje.some((p) => !p.kursId && !p.forma && !p.opis)) throw new BladReguly("Uzupełnij albo usuń puste wiersze.");
    await tx
      .delete(preferencjaProwadzacego)
      .where(and(eq(preferencjaProwadzacego.prowadzacyId, prowadzacyId), eq(preferencjaProwadzacego.semestrId, semestrId)));
    if (preferencje.length) {
      await tx.insert(preferencjaProwadzacego).values(
        preferencje.map((p) => ({
          prowadzacyId,
          semestrId,
          kursId: p.kursId,
          preferowanaForma: p.forma,
          opisDostepnosci: p.opis || null,
        })),
      );
    }
    await zapisz("Preferencje", `Zapisano preferencje: ${preferencje.length}`);
    return { komunikat: "Preferencje zostały zapisane" };
  },
);

export const ustawKatedre = akcja(
  z.object({ osoby: z.array(id).min(1).max(500), katedra: z.string().trim().max(100) }),
  ODP,
  async ({ osoby, katedra }, { tx, wydzialId, zapisz }) => {
    const zmienione = await tx
      .update(prowadzacy)
      .set({ katedra: katedra || null })
      .where(and(inArray(prowadzacy.id, osoby), eq(prowadzacy.wydzialId, wydzialId)))
      .returning({ id: prowadzacy.id });
    await zapisz("Prowadzący", `Katedra ${katedra || "–"}: osoby: ${zmienione.length}`);
    return { komunikat: "Katedra została zapisana" };
  },
);
