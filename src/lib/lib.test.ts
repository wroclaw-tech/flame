import { describe, expect, test } from "bun:test";
import { analizujOdpowiedz } from "./analiza";
import { zaproponujPrzydzial } from "./automat";
import { nazwaPlanu, odmiana, pasuje } from "./format";
import { ocenZmiane, razem, zbudujIndeks } from "./indeks";
import { nieobsadzone, przewidywaneGrupy, stanPensum } from "./pensum";
import { doTsv, liczbaZKomorki, zTsv } from "./schowek";
import type { Obsada, Osoba, Pozycja, PozycjaPropozycji, Rozliczenie } from "./typy";

const rozliczenie = (pensum: number, z: Partial<Rozliczenie> = {}): Rozliczenie => ({
  id: 1, grupa: "badawczo-dydaktyczna", stanowisko: "adiunkt", etat: 1, pensumBazowe: pensum, pensum, prog: 125,
  progGodzin: Math.floor(pensum * 1.25), limit: pensum * 2, zgodaProrektora: false, znizki: 0, inne: { zimowy: 0, letni: 0 }, ...z,
});
const osoba = (id: number, r: Rozliczenie | null, z: Partial<Osoba> = {}): Osoba => ({
  id, tytul: "dr", imie: "Test", nazwisko: `Osoba${id}`, email: `${id}@example.com`, katedra: null, wydzialId: 1,
  nauczyciel: Boolean(r), rozliczenie: r, pozaWydzialem: { zimowy: 0, letni: 0 }, ...z,
});
const pozycja = (id: number, z: Partial<Pozycja> = {}): Pozycja => ({
  id, planId: 1, kursId: id, kod: `K-${id}`, kurs: `Kurs ${id}`, forma: "L", godzinyGrupy: 30, studenci: 20, grupy: 2,
  grupyReczne: false, notatka: null, powierzenia: [], ...z,
});
const obsada = (z: Partial<Obsada>): Obsada => ({
  semestry: [{ id: 1, rokId: 1, rok: "2026/27", rodzaj: "letni", oznaczenie: "2026/27-L", termin: "2027-03-20" }],
  plany: [{ id: 1, semestrId: 1, planStudiowId: 1, kierunek: "Testowy", skrot: "TST", stopien: "I", formaStudiow: "stacjonarne", nabor: "TST-I nabór 2025", etap: 4, termin: "2027-03-20", dataZatwierdzenia: null, dataPrzekazania: null, przyczynaOpoznienia: null }],
  pozycje: [], osoby: [], kompetencje: {}, preferencje: [], ...z,
});

describe("pensum", () => {
  test("liczba grup (RB3)", () => {
    expect(przewidywaneGrupy("W", 90)).toBe(3);
    expect(przewidywaneGrupy("W", 150, true)).toBe(2);
    expect(przewidywaneGrupy("L", 19)).toBe(1);
    expect(przewidywaneGrupy("C", 0)).toBe(1);
  });
  test("stan na granicach progu i limitu (RB5, RB6)", () => {
    const r = rozliczenie(240);
    expect(stanPensum(r, 239).rodzaj).toBe("brak");
    expect(stanPensum(r, 240).rodzaj).toBe("pelne");
    expect(stanPensum(r, 300).rodzaj).toBe("pelne");
    expect(stanPensum(r, 301).rodzaj).toBe("zgoda");
    expect(stanPensum(r, 480).rodzaj).toBe("zgoda");
    expect(stanPensum(r, 481).rodzaj).toBe("limit");
    expect(stanPensum(null, 900).rodzaj).toBe("umowa");
  });
  test("do roku liczą się inne godziny i zajęcia na innych wydziałach", () => {
    const o = osoba(1, rozliczenie(240, { inne: { zimowy: 10, letni: 5 } }), { pozaWydzialem: { zimowy: 0, letni: 30 } });
    const i = zbudujIndeks(obsada({ osoby: [o], pozycje: [pozycja(1, { powierzenia: [{ id: 1, prowadzacyId: 1, godziny: 60, poZatwierdzeniu: false, notatka: null }] })] }));
    expect(razem(i, 1)).toBe(105);
    expect(i.godziny.get(1)).toEqual({ zimowy: 10, letni: 95, razem: 105 });
  });
  test("zmniejszenie godzin ponad limitem nie jest blokowane", () => {
    const o = osoba(1, rozliczenie(240));
    expect(ocenZmiane(o, 520, 500).blokada).toBe(false);
    expect(ocenZmiane(o, 470, 500).blokada).toBe(true);
  });
});

describe("przydział automatyczny", () => {
  test("nie przekracza pensum i wymaga kompetencji", () => {
    const dane = obsada({
      osoby: [osoba(1, rozliczenie(90)), osoba(2, rozliczenie(90)), osoba(3, rozliczenie(240))],
      pozycje: [pozycja(1, { grupy: 8 })],
      kompetencje: { 1: [1, 2] },
    });
    const { przydzialy, pozostalo } = zaproponujPrzydzial(dane, new Set([1]));
    expect(przydzialy.map((p) => p.prowadzacyId).sort()).toEqual([1, 2]);
    expect(przydzialy.every((p) => p.godziny <= 90)).toBe(true);
    expect(pozostalo[0]!.godziny).toBe(60);
  });
  test("uwzględnia preferencje i nie rusza planów spoza zakresu", () => {
    const dane = obsada({
      osoby: [osoba(1, rozliczenie(240)), osoba(2, rozliczenie(240))],
      pozycje: [pozycja(1), pozycja(2, { planId: 2 })],
      kompetencje: { 1: [1, 2], 2: [1, 2] },
      preferencje: [{ prowadzacyId: 2, kursId: 1, forma: "L", opis: null }],
    });
    expect(zaproponujPrzydzial(dane, new Set([1])).przydzialy).toEqual([{ zapotrzebowanieId: 1, prowadzacyId: 2, godziny: 60, bylo: 0 }]);
  });
  test("dolicza do istniejących powierzeń", () => {
    const p = pozycja(1, { powierzenia: [{ id: 1, prowadzacyId: 1, godziny: 15, poZatwierdzeniu: false, notatka: null }] });
    const { przydzialy } = zaproponujPrzydzial(obsada({ osoby: [osoba(1, rozliczenie(240))], pozycje: [p], kompetencje: { 1: [1] } }), new Set([1]));
    expect(nieobsadzone(p)).toBe(45);
    expect(przydzialy).toEqual([{ zapotrzebowanieId: 1, prowadzacyId: 1, godziny: 60, bylo: 15 }]);
  });
});

describe("schowek", () => {
  test("wklejanie z Excela", () => {
    expect(zTsv("10\t\r\n20\t 5 \r\n")).toEqual([["10", ""], ["20", "5"]]);
    expect(zTsv(doTsv([[1, 2], [3, ""]]))).toEqual([["1", "2"], ["3", ""]]);
    expect(liczbaZKomorki("1 200 h")).toBe(1200);
    expect(liczbaZKomorki("–")).toBe(0);
    expect(liczbaZKomorki("7,5")).toBeNull();
    expect(liczbaZKomorki("-3")).toBeNull();
    expect(liczbaZKomorki("abc")).toBeNull();
  });
});

describe("analiza odpowiedzi", () => {
  const pozycje: PozycjaPropozycji[] = [
    { id: 1, powierzenieId: 1, kod: "A-1", kurs: "Bazy danych", forma: "W", godziny: 30 },
    { id: 2, powierzenieId: 2, kod: "A-1", kurs: "Bazy danych", forma: "L", godziny: 60 },
    { id: 3, powierzenieId: 3, kod: "B-1", kurs: "Grafika komputerowa", forma: "L", godziny: 30 },
  ];
  test("wskazuje kurs i formę", () => {
    expect(analizujOdpowiedz("Nie mogę poprowadzić laboratorium z baz danych.", pozycje)).toMatchObject({ rodzaj: "odmowa", pozycje: [2] });
    expect(analizujOdpowiedz("Proszę o zmniejszenie godzin grafiki komputerowej", pozycje)).toMatchObject({ rodzaj: "prosbaOZmiane", pozycje: [3] });
  });
  test("niejasna treść wymaga weryfikacji", () => {
    expect(analizujOdpowiedz("Dzień dobry", pozycje).wymagaWeryfikacji).toBe(true);
    expect(analizujOdpowiedz("Nie zgadzam się", pozycje).rodzaj).toBe("odmowa");
  });
});

test("format", () => {
  expect(pasuje("lodz zolw", "Żółw z Łodzi")).toBe(true);
  expect(odmiana(22, "plan", "plany", "planów")).toBe("22 plany");
  expect(odmiana(12, "plan", "plany", "planów")).toBe("12 planów");
  expect(nazwaPlanu(obsada({}).plany[0]!)).toBe("TST I st. · nabór 2025 · sem. 4");
});
