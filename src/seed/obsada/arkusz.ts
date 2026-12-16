import { read, utils } from "xlsx";
import type { RodzajSemestru, RodzajZajec } from "../data/typy";

type Komorka = string | number | boolean | null;

export type OsobaArkusza = {
  kolumna: number;
  naglowek: string;
  tytul?: string;
  pensum?: number;
  sekcja: "dydaktyk" | "doktorant" | "inny" | "umowa";
};

export type FormaArkusza = {
  rodzaj: RodzajZajec;
  liczbaGodzin: number;
  liczbaGrup: number;
  godziny: Map<number, number>;
};

export type KursArkusza = {
  nazwa: string;
  semestr: RodzajSemestru;
  kierunek: string;
  rok: string;
  liczbaStudentow?: number;
  uwagi: string[];
  oznaczenia: string[];
  formy: FormaArkusza[];
};

const PIERWSZA_OSOBA = 10;
const PIERWSZY_KURS = 12;
const SEKCJE: Record<string, OsobaArkusza["sekcja"]> = {
  DYDAKTYCY: "dydaktyk",
  DOKTORANCI: "doktorant",
  Inni: "inny",
  Umowa: "umowa",
};

const tekst = (k: Komorka | undefined) => String(k ?? "").replace(/\s+/g, " ").trim();
const liczba = (k: Komorka | undefined) => (typeof k === "number" ? k : undefined);
const sumaLiczb = (k: Komorka | undefined) =>
  liczba(k) ?? (tekst(k).match(/\d+/g)?.reduce((suma, n) => suma + Number(n), 0) || undefined);

const normalizujTytul = (tytul: string) =>
  tytul
    .replace(/\.+$/, ".")
    .replace(/inż$/, "inż.")
    .replace(/hab\.?\s*inż/, "hab. inż") || undefined;

function wczytajOsoby(wiersze: Komorka[][]): OsobaArkusza[] {
  const [naglowki = [], tytuly = [], , pensa = []] = wiersze;
  const osoby: OsobaArkusza[] = [];
  let sekcja: OsobaArkusza["sekcja"] = "dydaktyk";
  for (let kolumna = PIERWSZA_OSOBA; kolumna < naglowki.length; kolumna++) {
    const naglowek = tekst(naglowki[kolumna]);
    if (!naglowek) continue;
    if (SEKCJE[naglowek]) {
      sekcja = SEKCJE[naglowek];
      continue;
    }
    osoby.push({
      kolumna,
      naglowek,
      tytul: normalizujTytul(tekst(tytuly[kolumna])),
      pensum: liczba(pensa[kolumna]),
      sekcja,
    });
  }
  return osoby;
}

export function wczytajArkusz(zawartosc: ArrayBuffer): { osoby: OsobaArkusza[]; kursy: KursArkusza[] } {
  const arkusz = read(zawartosc, { sheets: "BAZA" }).Sheets.BAZA;
  if (!arkusz) throw new Error("W pliku obsady nie ma arkusza BAZA.");
  const wiersze = utils.sheet_to_json<Komorka[]>(arkusz, { header: 1, defval: null, blankrows: true, range: 0 });
  const osoby = wczytajOsoby(wiersze);

  const kursy: KursArkusza[] = [];
  let kurs: KursArkusza | undefined;
  for (const wiersz of wiersze.slice(PIERWSZY_KURS)) {
    const [a, b, c, d, forma] = wiersz.slice(0, 5).map(tekst);
    if (forma && /^[WCLPS]$/.test(forma)) {
      if (!kurs) continue;
      if (a) kurs.uwagi.push(a);
      kurs.oznaczenia.push(...[b, c, d].filter((x): x is string => !!x));
      const godziny = new Map<number, number>();
      for (const { kolumna } of osoby) {
        const h = liczba(wiersz[kolumna]);
        if (h && h > 0) godziny.set(kolumna, Math.round(h));
      }
      const obsadzone = [...godziny.values()].reduce((x, y) => x + y, 0);
      const liczbaGrup = liczba(wiersz[6]) ?? (obsadzone ? 1 : 0);
      const liczbaGodzin = liczba(wiersz[5]) ?? (liczbaGrup ? obsadzone / liczbaGrup : 0);
      if (liczbaGrup > 0 && liczbaGodzin > 0) {
        kurs.formy.push({ rodzaj: forma as RodzajZajec, liczbaGodzin, liczbaGrup, godziny });
      }
    } else if (a && c && d) {
      const semestr = b === "zimowy" || b === "letni" ? b : kurs?.semestr;
      if (!semestr) throw new Error(`Nie rozpoznano semestru kursu ${a}.`);
      kurs = {
        nazwa: a,
        semestr,
        kierunek: c,
        rok: d,
        liczbaStudentow: sumaLiczb(wiersz[6]),
        uwagi: [],
        oznaczenia: [],
        formy: [],
      };
      kursy.push(kurs);
    } else if (a) {
      kurs = undefined;
    }
  }
  return { osoby, kursy };
}
