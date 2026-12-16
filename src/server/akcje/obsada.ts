"use server";

import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { powierzenieZajec, zapotrzebowanie } from "@/db/schema";
import { FORMY, h, odmiana, zaDni } from "@/lib/format";
import { akcja } from "../akcja";
import { BladReguly } from "../blad";
import { ocenPlan, powiadomDzialKsztalcenia } from "../plany";
import { nowaWersja } from "../propozycje";
import { sprawdzLimity, zablokujPozycje, zmienObsade } from "../reguly";

const godziny = z
  .number("Liczba godzin musi być liczbą całkowitą")
  .int("Liczba godzin musi być liczbą całkowitą")
  .min(0, "Liczba godzin nie może być ujemna")
  .max(5000);
const zmiana = z.object({ prowadzacyId: z.number().int(), godziny, bylo: z.number().int().optional() });

export const powierzGodziny = akcja(
  z.object({
    zapotrzebowanieId: z.number().int(),
    zmiany: z.array(zmiana).min(1, "Wybierz prowadzącego z listy").max(200),
    dodajKompetencje: z.boolean().optional(),
  }),
  ["osobaDokonujacaPowierzen"],
  async (dane, { tx, wydzialId, zapisz }) => {
    const { opisy, opis } = await zmienObsade(tx, wydzialId, dane);
    if (opisy.length) await zapisz("Powierzenie", opis);
    return { komunikat: "Powierzenie zostało zapisane" };
  },
);

export const powierzWiele = akcja(
  z.object({
    pozycje: z
      .array(z.object({ zapotrzebowanieId: z.number().int(), zmiany: z.array(zmiana).min(1) }))
      .min(1)
      .max(2000),
    dodajKompetencje: z.boolean().optional(),
    opis: z.string().max(200).default("Zmiana w arkuszu"),
  }),
  ["osobaDokonujacaPowierzen"],
  async ({ pozycje, dodajKompetencje, opis }, { tx, wydzialId, zapisz }) => {
    const opisy: string[] = [];
    const zwiekszone = new Map<number, Set<number>>();
    for (const p of [...pozycje].sort((a, b) => a.zapotrzebowanieId - b.zapotrzebowanieId)) {
      const wynik = await zmienObsade(tx, wydzialId, { ...p, dodajKompetencje, limityPozniej: true });
      const osoby = zwiekszone.get(wynik.pozycja.rokId) ?? new Set();
      zwiekszone.set(wynik.pozycja.rokId, osoby.union(new Set(wynik.zwiekszone)));
      if (wynik.opisy.length) opisy.push(wynik.opis);
    }
    for (const [rokId, osoby] of zwiekszone) await sprawdzLimity(tx, rokId, [...osoby]);
    if (opisy.length) {
      const reszta = opisy.length > 20 ? ` i ${opisy.length - 20} kolejnych` : "";
      await zapisz("Powierzenie", `${opis}: ${opisy.slice(0, 20).join(" | ")}${reszta}`);
    }
    return { komunikat: "Zmiany zostały zapisane" };
  },
);

export const ustawZapotrzebowanie = akcja(
  z.object({
    zapotrzebowanieId: z.number().int(),
    studenci: z
      .number("Liczba studentów musi być liczbą całkowitą")
      .int("Liczba studentów musi być liczbą całkowitą")
      .min(0)
      .max(5000)
      .optional(),
    grupy: z.number().int("Liczba grup musi być liczbą całkowitą").min(1, "Musi być co najmniej jedna grupa").max(200).nullish(),
  }),
  ["osobaDokonujacaPowierzen"],
  async ({ zapotrzebowanieId, studenci, grupy }, { tx, wydzialId, zapisz }) => {
    const przed = await zablokujPozycje(tx, zapotrzebowanieId);
    if (przed.wydzialId !== wydzialId) throw new BladReguly("Możesz zmieniać tylko plany swojego wydziału.");
    if (przed.zatwierdzony) {
      throw new BladReguly("Plan jest zatwierdzony. Grupę można dorobić tylko razem z powierzeniem jej godzin.");
    }
    await tx
      .update(zapotrzebowanie)
      .set({
        ...(studenci !== undefined && { liczbaStudentow: studenci }),
        ...(grupy !== undefined && { rzeczywistaLiczbaGrup: grupy }),
      })
      .where(eq(zapotrzebowanie.id, zapotrzebowanieId));
    const [po] = await tx.execute<{ grupy: number; wolne: number }>(
      sql`select liczba_grup as grupy, godziny_nieobsadzone as wolne from v_zapotrzebowanie where id = ${zapotrzebowanieId}`,
    );
    if (po!.wolne < 0) {
      throw new BladReguly(`Powierzono już o ${h(-po!.wolne)} więcej. Najpierw zdejmij godziny prowadzącym.`);
    }
    await zapisz(
      "Zapotrzebowanie",
      `${przed.kurs} (${przed.forma}): grupy ${przed.grupy} → ${po!.grupy}${studenci !== undefined ? `, studenci: ${studenci}` : ""}`,
    );
    return { komunikat: "Zapotrzebowanie zostało zapisane" };
  },
);

export const dorobGrupe = akcja(
  z.object({
    zapotrzebowanieId: z.number().int(),
    liczbaGrup: z.number().int().min(1, "Podaj liczbę nowych grup").max(50),
    zmiany: z.array(zmiana).max(50),
    zgloszenieId: z.number().int().optional(),
    wyslijPropozycje: z.boolean(),
  }),
  ["osobaDokonujacaPowierzen"],
  async ({ zapotrzebowanieId, liczbaGrup, zmiany, zgloszenieId, wyslijPropozycje }, { tx, wydzialId, zapisz }) => {
    const przed = await zablokujPozycje(tx, zapotrzebowanieId);
    const { pozycja, opisy, zwiekszone } = await zmienObsade(tx, wydzialId, {
      zapotrzebowanieId,
      zmiany,
      nowaLiczbaGrup: przed.grupy + liczbaGrup,
    });
    if (zgloszenieId) {
      const zamkniete = await tx.execute(sql`
        update zgloszenie_dorobienia_grupy set status = 'zrealizowane'
        where id = ${zgloszenieId} and zapotrzebowanie_id = ${zapotrzebowanieId} and status = 'oczekujace'
        returning id
      `);
      if (!zamkniete.length) throw new BladReguly("To zgłoszenie zostało już rozpatrzone.", "konflikt");
    }
    await zapisz(
      "Dorobienie grupy",
      `${pozycja.kurs} (${pozycja.forma}): grupy ${przed.grupy} → ${pozycja.grupy}. ${opisy.join("; ")}`,
    );
    const ocena = await ocenPlan(tx, pozycja.planId, wydzialId);
    let wyslane = 0;
    if (wyslijPropozycje) {
      const informacja = `Dorobiono ${odmiana(liczbaGrup, "grupę", "grupy", "grup")}: ${pozycja.kurs} (${pozycja.forma}).`;
      for (const prowadzacyId of zwiekszone) {
        const adresat = { prowadzacyId, semestrId: ocena.semestrId, wydzialId, termin: zaDni(7), informacja };
        if (await nowaWersja(tx, adresat)) wyslane++;
      }
    }
    if (pozycja.zatwierdzony) {
      await powiadomDzialKsztalcenia(tx, {
        wydzialId,
        semestrId: ocena.semestrId,
        rodzaj: "dorobienieGrupy",
        temat: `Dorobiono grupę: ${pozycja.kurs} (${pozycja.forma}), semestr ${ocena.semestr}`,
        tresc: `Dzień dobry,\n\nw zatwierdzonym planie ${ocena.nazwa} zwiększono liczbę grup kursu ${pozycja.kod} ${pozycja.kurs} (${FORMY[pozycja.forma]}): ${przed.grupy} → ${pozycja.grupy}.\n\n${opisy.join("\n")}`,
      });
    }
    return { komunikat: `Grupa została dorobiona${wyslane ? `, wysłane propozycje: ${wyslane}` : ""}` };
  },
);

export const zapiszNotatke = akcja(
  z.object({
    zapotrzebowanieId: z.number().int(),
    prowadzacyId: z.number().int().optional(),
    notatka: z.string().trim().max(2000, "Notatka może mieć najwyżej 2000 znaków"),
  }),
  ["osobaDokonujacaPowierzen"],
  async ({ zapotrzebowanieId, prowadzacyId, notatka }, { tx, wydzialId }) => {
    const pozycja = await zablokujPozycje(tx, zapotrzebowanieId);
    if (pozycja.wydzialId !== wydzialId) throw new BladReguly("Możesz zmieniać tylko plany swojego wydziału.");
    const tresc = { notatka: notatka || null };
    if (!prowadzacyId) {
      await tx.update(zapotrzebowanie).set(tresc).where(eq(zapotrzebowanie.id, zapotrzebowanieId));
    } else {
      await tx
        .update(powierzenieZajec)
        .set(tresc)
        .where(and(eq(powierzenieZajec.zapotrzebowanieId, zapotrzebowanieId), eq(powierzenieZajec.prowadzacyId, prowadzacyId)));
    }
    return { komunikat: notatka ? "Notatka została zapisana" : "Notatka została usunięta" };
  },
);
