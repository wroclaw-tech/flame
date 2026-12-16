import { policzGodziny, stanPensum } from "./pensum";
import type { Obsada, Osoba, Pozycja } from "./typy";

export function zbudujIndeks(obsada: Obsada) {
  return {
    obsada,
    plany: new Map(obsada.plany.map((p) => [p.id, p])),
    osoby: new Map(obsada.osoby.map((o) => [o.id, o])),
    pozycje: new Map(obsada.pozycje.map((p) => [p.id, p])),
    semestry: new Map(obsada.semestry.map((s) => [s.id, s])),
    godziny: policzGodziny(obsada.osoby, obsada.pozycje, obsada.plany, obsada.semestry),
  };
}
export type Indeks = ReturnType<typeof zbudujIndeks>;

export const razem = (i: Indeks, osobaId: number) => i.godziny.get(osobaId)?.razem ?? 0;

export function preferencjaOsoby(i: Indeks, osobaId: number, pozycja: Pozycja) {
  const lista = i.obsada.preferencje.filter((p) => p.prowadzacyId === osobaId);
  const kurs = lista.find((p) => p.kursId === pozycja.kursId);
  if (kurs) return !kurs.forma || kurs.forma === pozycja.forma ? "preferuje ten kurs" : `preferuje ten kurs (${kurs.forma})`;
  return lista.some((p) => !p.kursId && p.forma === pozycja.forma) ? "preferuje tę formę" : null;
}

export function osobyZBrakami(i: Indeks, wydzialId: number, oprocz: number[]): { osoba: Osoba; brak: number }[] {
  return i.obsada.osoby
    .filter((o) => o.wydzialId === wydzialId && o.rozliczenie && !oprocz.includes(o.id))
    .map((osoba) => ({ osoba, brak: osoba.rozliczenie!.pensum - razem(i, osoba.id) }))
    .filter((x) => x.brak > 0)
    .sort((a, b) => b.brak - a.brak);
}

export function ocenZmiane(osoba: Osoba, przed: number, po: number) {
  const r = osoba.rozliczenie;
  if (!r) return { blokada: false, zgoda: false, ponad: false, stan: stanPensum(null, po) };
  return {
    blokada: po > r.limit && po > przed,
    zgoda: po > r.progGodzin && po <= r.limit,
    ponad: po > r.pensum && po > przed,
    stan: stanPensum(r, po),
  };
}
