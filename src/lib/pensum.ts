import type { Osoba, Pozycja, Plan, RodzajSemestru, Rozliczenie, Semestr } from "./typy";

export type Godziny = { zimowy: number; letni: number; razem: number };

export type Stan =
  | { rodzaj: "brak"; opis: string }
  | { rodzaj: "pelne"; opis: string }
  | { rodzaj: "zgoda"; opis: string }
  | { rodzaj: "limit"; opis: string }
  | { rodzaj: "umowa"; opis: string };

export const godzinyPozycji = (p: Pozycja) => p.grupy * p.godzinyGrupy;
export const obsadzone = (p: Pozycja) => p.powierzenia.reduce((s, x) => s + x.godziny, 0);
export const nieobsadzone = (p: Pozycja) => godzinyPozycji(p) - obsadzone(p);

export function policzGodziny(osoby: Osoba[], pozycje: Pozycja[], plany: Plan[], semestry: Semestr[]) {
  const rodzajSemestru = new Map(semestry.map((s) => [s.id, s.rodzaj]));
  const semestrPlanu = new Map(plany.map((p) => [p.id, rodzajSemestru.get(p.semestrId)!]));
  const wynik = new Map<number, Godziny>(
    osoby.map((o) => {
      const zimowy = o.pozaWydzialem.zimowy + (o.rozliczenie?.inne.zimowy ?? 0);
      const letni = o.pozaWydzialem.letni + (o.rozliczenie?.inne.letni ?? 0);
      return [o.id, { zimowy, letni, razem: zimowy + letni }];
    }),
  );
  for (const pozycja of pozycje) {
    const semestr: RodzajSemestru = semestrPlanu.get(pozycja.planId)!;
    for (const { prowadzacyId, godziny } of pozycja.powierzenia) {
      const suma = wynik.get(prowadzacyId);
      if (!suma) continue;
      suma[semestr] += godziny;
      suma.razem += godziny;
    }
  }
  return wynik;
}

export function stanPensum(rozliczenie: Rozliczenie | null, razem: number): Stan {
  if (!rozliczenie) return { rodzaj: "umowa", opis: "bez pensum" };
  const { pensum, limit, progGodzin, prog } = rozliczenie;
  if (razem > limit) return { rodzaj: "limit", opis: `ponad limit o ${razem - limit} h` };
  if (razem > progGodzin) return { rodzaj: "zgoda", opis: `wymaga zgody (> ${prog}%)` };
  if (razem < pensum) return { rodzaj: "brak", opis: `brakuje ${pensum - razem} h` };
  return { rodzaj: "pelne", opis: razem === pensum ? "pełne pensum" : `pełne pensum, +${razem - pensum} h` };
}

export const procentPensum = (rozliczenie: Rozliczenie, razem: number) =>
  rozliczenie.pensum ? Math.round((razem / rozliczenie.pensum) * 100) : 100;

export const MIN_GRUPA = { W: 30, C: 25, S: 15, L: 10, P: 10 } as const;

export const przewidywaneGrupy = (forma: keyof typeof MIN_GRUPA, studenci: number, ogolny = false) =>
  Math.max(1, Math.floor(studenci / (forma === "W" && ogolny ? 70 : MIN_GRUPA[forma])));
