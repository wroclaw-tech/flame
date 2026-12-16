import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { read, utils } from "xlsx";
import type { Tx } from "@/db/client";
import {
  ekspertZewnetrzny,
  etap,
  etapKurs,
  formaZajec,
  grupaPracownicza,
  kierunek,
  kurs,
  nauczycielAkademicki,
  normaPensum,
  planStudiow,
  prowadzacy,
  roczneRozliczeniePensum,
  znizkaPensum,
} from "@/db/schema";
import { KOLEJNOSC_FORM, STANOWISKA } from "@/lib/format";
import type { RodzajZajec, Stanowisko } from "@/lib/typy";
import { BladReguly } from "./blad";
import { sprawdzLimity } from "./reguly";

export const KOLUMNY = {
  Program: [
    "Kierunek", "Skrót", "Stopień", "Forma studiów", "Obowiązuje od", "Semestr", "Kod kursu", "Nazwa kursu", "ECTS", "Ogólny",
    ...KOLEJNOSC_FORM,
  ],
  Prowadzący: [
    "Tytuł", "Imię", "Nazwisko", "E-mail", "Katedra", "Rodzaj", "Numer", "Grupa pracownicza", "Stanowisko", "Etat",
    "Zniżka – funkcja", "Zniżka – osiągnięcia", "Zniżka – ważne zadania", "Zniżka – inna",
  ],
} as const;

export const PRZYKLADY = {
  Program: ["Informatyka Stosowana", "IST", "I", "stacjonarne", "2026/27", 1, "PRZYKLAD-001", "Przykładowy kurs", 5, "nie", 30, "", 30, "", ""],
  Prowadzący: ["dr inż.", "Jan", "Przykładowy", "jan.przykladowy@example.com", "K45", "nauczyciel", "P0001", "badawczo-dydaktyczna", "adiunkt", 1, 30, "", "", ""],
};

export type BladImportu = { arkusz: string; wiersz: number; tekst: string };
export type Raport = {
  bledy: BladImportu[];
  kierunki: number;
  plany: number;
  kursy: number;
  prowadzacy: number;
  zapisano: boolean;
};

type Kurs = {
  wiersz: number;
  kierunek: string;
  skrot: string;
  stopien: "I" | "II";
  formaStudiow: "stacjonarne" | "niestacjonarne";
  obowiazujeOd: string;
  semestr: number;
  kod: string;
  nazwa: string;
  ects: number;
  ogolny: boolean;
  formy: { rodzaj: RodzajZajec; liczbaGodzin: number }[];
};

type Osoba = {
  wiersz: number;
  tytul: string;
  imie: string;
  nazwisko: string;
  email: string;
  katedra: string;
  nauczyciel: boolean;
  numer: string;
  grupa: string;
  stanowisko: Stanowisko | null;
  etat: number;
  znizki: { podstawa: "pelnionaFunkcja" | "osiagnieciaNaukowe" | "wazneZadaniaUczelni" | "inna"; liczbaGodzin: number }[];
};

const PODSTAWY = {
  "Zniżka – funkcja": "pelnionaFunkcja",
  "Zniżka – osiągnięcia": "osiagnieciaNaukowe",
  "Zniżka – ważne zadania": "wazneZadaniaUczelni",
  "Zniżka – inna": "inna",
} as const;

export function wczytajPlik(plik: ArrayBuffer) {
  const bledy: BladImportu[] = [];
  const kursy: Kurs[] = [];
  const osoby: Osoba[] = [];
  let skoroszyt;
  try {
    skoroszyt = read(plik);
  } catch {
    throw new BladReguly("Nie udało się odczytać pliku. Wybierz plik XLSX zgodny z szablonem.");
  }
  let znalezione = 0;
  for (const nazwa of ["Program", "Prowadzący"] as const) {
    const arkusz = skoroszyt.Sheets[nazwa];
    if (!arkusz) continue;
    znalezione++;
    const wiersze = utils.sheet_to_json<Record<string, unknown>>(arkusz, { defval: "", blankrows: true });
    const brak = KOLUMNY[nazwa].filter((k) => wiersze.length > 0 && !(k in wiersze[0]!));
    if (brak.length) {
      bledy.push({ arkusz: nazwa, wiersz: 1, tekst: `Brak kolumn: ${brak.join(", ")}` });
      continue;
    }
    wiersze.forEach((w, i) => {
      const wiersz = i + 2;
      if (Object.values(w).every((x) => x === "")) return;
      const t = (k: string) => String(w[k] ?? "").trim();
      const blad = (tekst: string) => bledy.push({ arkusz: nazwa, wiersz, tekst });
      const wymagane = (...pola: string[]) => {
        const puste = pola.filter((p) => !t(p));
        if (puste.length) blad(`Uzupełnij: ${puste.join(", ")}`);
        return !puste.length;
      };
      const godziny = (k: string) => {
        if (!t(k)) return 0;
        const n = Number(t(k).replace(",", "."));
        if (!Number.isInteger(n) || n < 0) {
          blad(`${k}: „${t(k)}” nie jest liczbą całkowitą`);
          return 0;
        }
        return n;
      };
      const przed = bledy.length;
      if (nazwa === "Program") {
        if (!wymagane("Kierunek", "Skrót", "Stopień", "Forma studiów", "Obowiązuje od", "Semestr", "Kod kursu", "Nazwa kursu")) return;
        const stopien = t("Stopień").toUpperCase().replace("1", "I").replace("2", "II");
        const formaStudiow = t("Forma studiów").toLowerCase();
        const semestr = godziny("Semestr");
        if (stopien !== "I" && stopien !== "II") blad("Stopień: wpisz I albo II");
        if (formaStudiow !== "stacjonarne" && formaStudiow !== "niestacjonarne") blad("Forma studiów: wpisz stacjonarne albo niestacjonarne");
        if (semestr < 1 || semestr > 8) blad("Semestr: wpisz liczbę od 1 do 8");
        const formy = KOLEJNOSC_FORM.map((rodzaj) => ({ rodzaj, liczbaGodzin: godziny(rodzaj) })).filter((f) => f.liczbaGodzin);
        if (!formy.length) blad("Podaj godziny co najmniej jednej formy zajęć (W, C, L, P, S)");
        const kurs: Kurs = {
          wiersz,
          kierunek: t("Kierunek"),
          skrot: t("Skrót"),
          stopien: stopien as "I",
          formaStudiow: formaStudiow as "stacjonarne",
          obowiazujeOd: t("Obowiązuje od"),
          semestr,
          kod: t("Kod kursu"),
          nazwa: t("Nazwa kursu"),
          ects: godziny("ECTS"),
          ogolny: /^(tak|x|1|true)$/i.test(t("Ogólny")),
          formy,
        };
        const inny = kursy.find((k) => k.kod === kurs.kod);
        if (inny && (inny.nazwa !== kurs.nazwa || JSON.stringify(inny.formy) !== JSON.stringify(kurs.formy))) {
          blad(`Kod ${kurs.kod} ma w wierszu ${inny.wiersz} inną nazwę albo inne godziny`);
        }
        if (bledy.length === przed) kursy.push(kurs);
      } else {
        if (!wymagane("Imię", "Nazwisko", "E-mail", "Rodzaj")) return;
        const nauczyciel = /^nauczyciel/i.test(t("Rodzaj"));
        if (!nauczyciel && !/^ekspert/i.test(t("Rodzaj"))) blad("Rodzaj: wpisz nauczyciel albo ekspert");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t("E-mail"))) blad("E-mail: nieprawidłowy adres");
        const email = t("E-mail").toLowerCase();
        const powtorzony = osoby.find((o) => o.email === email);
        if (powtorzony) blad(`E-mail powtarza się z wierszem ${powtorzony.wiersz}`);
        const stanowisko = (Object.entries(STANOWISKA).find(([, v]) => v === t("Stanowisko").toLowerCase())?.[0] ?? null) as Stanowisko | null;
        const etat = Number((t("Etat") || "1").replace(",", "."));
        if (nauczyciel) {
          if (!wymagane("Numer", "Grupa pracownicza", "Stanowisko")) return;
          if (!stanowisko) blad(`Stanowisko: wpisz jedno z: ${Object.values(STANOWISKA).join(", ")}`);
          if (!(etat > 0 && etat <= 1)) blad("Etat: wpisz liczbę większą od 0, najwyżej 1");
        }
        const osoba: Osoba = {
          wiersz,
          tytul: t("Tytuł"),
          imie: t("Imię"),
          nazwisko: t("Nazwisko"),
          email,
          katedra: t("Katedra"),
          nauczyciel,
          numer: t("Numer"),
          grupa: t("Grupa pracownicza").toLowerCase(),
          stanowisko,
          etat,
          znizki: Object.entries(PODSTAWY)
            .map(([k, podstawa]) => ({ podstawa, liczbaGodzin: godziny(k) }))
            .filter((z) => z.liczbaGodzin),
        };
        if (bledy.length === przed) osoby.push(osoba);
      }
    });
  }
  if (!znalezione) throw new BladReguly("Plik nie ma arkusza „Program” ani „Prowadzący”. Pobierz szablon i uzupełnij go.");
  return { bledy, kursy, osoby };
}

export async function zapiszImport(tx: Tx, wydzialId: number, rokId: number, dane: ReturnType<typeof wczytajPlik>): Promise<Raport> {
  const bledy = [...dane.bledy];
  const kierunki = new Map<string, number>();
  const plany = new Map<string, { id: number; etapy: Map<number, number> }>();

  for (const k of dane.kursy) {
    const blad = (tekst: string) => bledy.push({ arkusz: "Program", wiersz: k.wiersz, tekst });
    if (!kierunki.has(k.skrot)) {
      const [jest] = await tx.select().from(kierunek).where(and(eq(kierunek.wydzialId, wydzialId), eq(kierunek.skrot, k.skrot)));
      const id = jest?.id ?? (await tx.insert(kierunek).values({ wydzialId, nazwa: k.kierunek, skrot: k.skrot }).returning())[0]!.id;
      kierunki.set(k.skrot, id);
    }
    const kierunekId = kierunki.get(k.skrot)!;
    const klucz = [k.skrot, k.stopien, k.formaStudiow, k.obowiazujeOd].join("|");
    let plan = plany.get(klucz);
    if (!plan) {
      const warunek = { kierunekId, stopien: k.stopien, formaStudiow: k.formaStudiow, obowiazujeOd: k.obowiazujeOd };
      const [jest] = await tx
        .select()
        .from(planStudiow)
        .where(
          and(
            eq(planStudiow.kierunekId, kierunekId),
            eq(planStudiow.stopien, k.stopien),
            eq(planStudiow.formaStudiow, k.formaStudiow),
            eq(planStudiow.obowiazujeOd, k.obowiazujeOd),
          ),
        );
      const id = jest?.id ?? (await tx.insert(planStudiow).values(warunek).returning())[0]!.id;
      const etapy = await tx.select().from(etap).where(eq(etap.planStudiowId, id));
      plan = { id, etapy: new Map(etapy.map((e) => [e.numer, e.id])) };
      plany.set(klucz, plan);
    }
    if (!plan.etapy.has(k.semestr)) {
      const [e] = await tx.insert(etap).values({ planStudiowId: plan.id, numer: k.semestr }).returning();
      plan.etapy.set(k.semestr, e!.id);
    }
    const [jest] = await tx.select().from(kurs).where(eq(kurs.kod, k.kod));
    let kursId = jest?.id;
    if (jest) {
      const formy = await tx.select().from(formaZajec).where(eq(formaZajec.kursId, jest.id));
      const zgodne =
        jest.nazwa === k.nazwa &&
        formy.length === k.formy.length &&
        k.formy.every((f) => formy.some((x) => x.rodzaj === f.rodzaj && x.liczbaGodzin === f.liczbaGodzin));
      if (!zgodne) {
        blad(`Kurs ${k.kod} jest już w bazie z inną nazwą albo godzinami. Zmień go w widoku „Program studiów”`);
        continue;
      }
    } else {
      const [nowy] = await tx.insert(kurs).values({ kod: k.kod, nazwa: k.nazwa, punktyEcts: k.ects, ogolny: k.ogolny }).returning();
      kursId = nowy!.id;
      await tx.insert(formaZajec).values(k.formy.map((f) => ({ ...f, kursId: kursId! })));
    }
    await tx.insert(etapKurs).values({ etapId: plan.etapy.get(k.semestr)!, kursId: kursId! }).onConflictDoNothing();
  }

  const normy = await tx
    .select({ id: normaPensum.id, grupa: grupaPracownicza.nazwa, stanowisko: normaPensum.stanowisko })
    .from(normaPensum)
    .innerJoin(grupaPracownicza, eq(grupaPracownicza.id, normaPensum.grupaPracowniczaId));
  const zPensum: number[] = [];
  for (const o of dane.osoby) {
    const blad = (tekst: string) => bledy.push({ arkusz: "Prowadzący", wiersz: o.wiersz, tekst });
    const norma = normy.find((n) => n.grupa === o.grupa && n.stanowisko === o.stanowisko);
    if (o.nauczyciel && !norma) {
      blad(`Nie ma normy pensum dla grupy „${o.grupa}” i tego stanowiska`);
      continue;
    }
    const [jest] = await tx.select().from(prowadzacy).where(sql`lower(${prowadzacy.adresEmail}) = ${o.email}`);
    if (jest && jest.wydzialId !== wydzialId) {
      blad("Osoba z tym adresem należy do innego wydziału");
      continue;
    }
    const wartosci = { tytul: o.tytul || null, imie: o.imie, nazwisko: o.nazwisko, adresEmail: o.email, katedra: o.katedra || null };
    let id = jest?.id;
    if (id) await tx.update(prowadzacy).set(wartosci).where(eq(prowadzacy.id, id));
    else id = (await tx.insert(prowadzacy).values({ ...wartosci, wydzialId }).returning())[0]!.id;

    if (!o.nauczyciel) {
      const [n] = await tx.select().from(nauczycielAkademicki).where(eq(nauczycielAkademicki.prowadzacyId, id));
      if (n) blad("Ta osoba jest w bazie nauczycielem akademickim");
      else await tx.insert(ekspertZewnetrzny).values({ prowadzacyId: id, numerUmowy: o.numer || null }).onConflictDoNothing();
      continue;
    }
    const [numer] = await tx.select().from(nauczycielAkademicki).where(eq(nauczycielAkademicki.numerPracownika, o.numer));
    if (numer && numer.prowadzacyId !== id) {
      blad(`Numer pracownika ${o.numer} ma już inna osoba`);
      continue;
    }
    await tx.delete(ekspertZewnetrzny).where(eq(ekspertZewnetrzny.prowadzacyId, id));
    await tx
      .insert(nauczycielAkademicki)
      .values({ prowadzacyId: id, numerPracownika: o.numer })
      .onConflictDoUpdate({ target: nauczycielAkademicki.prowadzacyId, set: { numerPracownika: o.numer } });
    const rozliczenie = { normaPensumId: norma!.id, wymiarEtatu: o.etat.toFixed(2) };
    const [r] = await tx
      .insert(roczneRozliczeniePensum)
      .values({ nauczycielAkademickiId: id, rokAkademickiId: rokId, ...rozliczenie })
      .onConflictDoUpdate({
        target: [roczneRozliczeniePensum.nauczycielAkademickiId, roczneRozliczeniePensum.rokAkademickiId],
        set: rozliczenie,
      })
      .returning();
    await tx.delete(znizkaPensum).where(eq(znizkaPensum.roczneRozliczeniePensumId, r!.id));
    if (o.znizki.length) await tx.insert(znizkaPensum).values(o.znizki.map((z) => ({ ...z, roczneRozliczeniePensumId: r!.id })));
    zPensum.push(id);
  }
  await sprawdzLimity(tx, rokId, zPensum);
  return {
    bledy: bledy.sort((a, b) => a.arkusz.localeCompare(b.arkusz) || a.wiersz - b.wiersz),
    kierunki: kierunki.size,
    plany: plany.size,
    kursy: new Set(dane.kursy.map((k) => k.kod)).size,
    prowadzacy: dane.osoby.length,
    zapisano: false,
  };
}
