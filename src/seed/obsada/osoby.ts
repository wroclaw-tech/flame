import type { GrupaPracownicza } from "../data/normy";
import { normyPensum } from "../data/normy";
import type { EkspertZewnetrzny, NauczycielAkademicki, RoczneRozliczenie } from "../data/prowadzacy";
import type { Stanowisko } from "../data/typy";
import type { OsobaArkusza } from "./arkusz";

const STANOWISKA: Record<string, [GrupaPracownicza, Stanowisko]> = {
  PR_BD: ["badawczo-dydaktyczna", "profesor"],
  PRU_BD: ["badawczo-dydaktyczna", "profesorUczelni"],
  AD_BD: ["badawczo-dydaktyczna", "adiunkt"],
  AS_BD: ["badawczo-dydaktyczna", "asystent"],
  PR_D: ["dydaktyczna", "profesor"],
  PRU_D: ["dydaktyczna", "profesorUczelni"],
  AD_D: ["dydaktyczna", "adiunkt"],
  AS_D: ["dydaktyczna", "asystent"],
  STW: ["dydaktyczna", "starszyWykladowca"],
};

// Pensum z arkusza jest liczone wg ZW 63/2019, a normy w bazie wg aktualnego regulaminu (RB4).
const DAWNE_PENSUM_DYDAKTYCZNE = 330;
const DAWNE_PENSUM_BADAWCZE: Partial<Record<Stanowisko, number>> = {
  profesor: 180,
  profesorUczelni: 225,
  adiunkt: 225,
  asystent: 240,
};

export const bezZnakow = (t: string) =>
  t
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

const trzonNaglowka = (naglowek: string) =>
  naglowek
    .replace(/\(.*?\)/g, "")
    .replace(/\s+-.*$|-\s*\d.*$|\s+-?K\d+$|\s*-\s+.*$/g, "")
    .trim();

function rozdzielNazwiska(osoby: OsobaArkusza[]) {
  const czlony = osoby.map((o) => trzonNaglowka(o.naglowek).split(" "));
  return osoby.map((o, i) => {
    const [pierwszy = "", ...reszta] = czlony[i]!;
    if (/,\s*\D/.test(o.naglowek)) return { imie: "–", nazwisko: o.naglowek };
    if (!reszta.length) return { imie: "–", nazwisko: pierwszy };
    const inni = czlony.filter((_, j) => j !== i);
    const odwrocone = inni.some((c) => c[1] === pierwszy) && !inni.some((c) => c[1] === reszta[0]);
    return odwrocone
      ? { imie: pierwszy, nazwisko: reszta.join(" ") }
      : { imie: reszta.join(" "), nazwisko: pierwszy };
  });
}

function ustalStanowisko({ naglowek, tytul = "", pensum = 0 }: OsobaArkusza): [GrupaPracownicza, Stanowisko] {
  const kod = naglowek.match(/\b(PRU?|AD|AS)_(BD|D)\b|\bSTW\b/)?.[0];
  if (kod) return STANOWISKA[kod]!;
  const grupa = pensum >= DAWNE_PENSUM_DYDAKTYCZNE ? "D" : "BD";
  if (tytul.startsWith("prof")) return STANOWISKA[`PR_${grupa}`]!;
  if (tytul.startsWith("dr hab")) return STANOWISKA[`PRU_${grupa}`]!;
  return STANOWISKA[`${tytul.startsWith("dr") ? "AD" : "AS"}_${grupa}`]!;
}

function ustalRozliczenie(osoba: OsobaArkusza, rok: string): RoczneRozliczenie {
  const [grupaPracownicza, stanowisko] = ustalStanowisko(osoba);
  const dydaktyczna = grupaPracownicza === "dydaktyczna";
  const dawne = dydaktyczna ? DAWNE_PENSUM_DYDAKTYCZNE : DAWNE_PENSUM_BADAWCZE[stanowisko]!;
  const etat = Number(osoba.naglowek.match(/(\d[.,]\d+)\s*etatu/)?.[1]?.replace(",", ".") ?? 1);
  const udzial = Math.min((osoba.pensum ?? dawne) / dawne, 1);
  const obnizka = 1 - udzial / etat;
  const podstawa = { rok, grupaPracownicza, stanowisko };

  if (obnizka < 0.03) return { ...podstawa, wymiarEtatu: etat.toFixed(2) };
  if (obnizka > (dydaktyczna ? 1 / 3 : 1 / 2)) return { ...podstawa, wymiarEtatu: udzial.toFixed(2) };
  const norma = normyPensum.find((n) => n.grupaPracownicza === grupaPracownicza && n.stanowisko === stanowisko)!;
  return {
    ...podstawa,
    wymiarEtatu: etat.toFixed(2),
    znizki: [
      {
        podstawa: "inna",
        opis: "Obniżka pensum wyliczona z arkusza obsady",
        liczbaGodzin: Math.round(norma.pensumBazowe * etat * obnizka),
      },
    ],
  };
}

export function zbudujOsoby(osoby: OsobaArkusza[], rok: string, wydzial: string, uzyte: Set<number>) {
  const nazwiska = rozdzielNazwiska(osoby);
  const adresy = new Map<number, string>();
  const zajete = new Set<string>();
  const nauczyciele: NauczycielAkademicki[] = [];
  const eksperci: EkspertZewnetrzny[] = [];

  osoby.forEach((osoba, i) => {
    if (osoba.sekcja !== "dydaktyk" && !uzyte.has(osoba.kolumna)) return;
    const { imie, nazwisko } = nazwiska[i]!;
    const login = bezZnakow(`${imie}.${nazwisko}`).replace(/[^a-z0-9.]+/g, "-").replace(/^[-.]+|[-.]+$/g, "");
    const adresEmail = zajete.has(login) ? `${login}.${osoba.kolumna}@flame.test` : `${login}@flame.test`;
    zajete.add(login);
    adresy.set(osoba.kolumna, adresEmail);
    const dane = { wydzial, tytul: osoba.tytul, imie, nazwisko, adresEmail, katedra: osoba.katedra, kompetencje: [] as string[] };
    if (osoba.sekcja === "dydaktyk") {
      const numerPracownika = `T${String(osoba.kolumna).padStart(5, "0")}`;
      const rozliczenie = { ...ustalRozliczenie(osoba, rok), inneGodziny: osoba.inneGodziny };
      nauczyciele.push({ ...dane, numerPracownika, rozliczenia: [rozliczenie] });
    } else {
      eksperci.push(dane);
    }
  });

  return { nauczyciele, eksperci, adresy, nazwiska: nazwiska.map((n) => n.nazwisko) };
}
