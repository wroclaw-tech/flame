import type {
  FormaStudiow,
  PodstawaZnizki,
  RodzajInnychGodzin,
  RodzajOdpowiedzi,
  RodzajSemestru,
  RodzajZajec,
  Rola,
  Stanowisko,
  StatusPropozycji,
  StatusZgloszenia,
  StopienStudiow,
  ZadanieZmiany,
} from "@/seed/data/typy";

export type {
  FormaStudiow,
  PodstawaZnizki,
  RodzajInnychGodzin,
  RodzajOdpowiedzi,
  RodzajSemestru,
  RodzajZajec,
  Rola,
  Stanowisko,
  StatusPropozycji,
  StatusZgloszenia,
  StopienStudiow,
  ZadanieZmiany,
};

export type Wynik<T = undefined> = { ok: true; dane: T; komunikat?: string } | { ok: false; blad: string; kod?: "kompetencja" | "konflikt" };

export type Konto = {
  id: number;
  login: string;
  nazwa: string;
  email: string;
  zdjecie: string | null;
  role: Rola[];
  prowadzacyId: number | null;
  wydzialId: number | null;
  wydzial: string | null;
  wydzialNazwa: string | null;
};

export type Semestr = {
  id: number;
  rokId: number;
  rok: string;
  rodzaj: RodzajSemestru;
  oznaczenie: string;
  termin: string;
};

export type Plan = {
  id: number;
  semestrId: number;
  planStudiowId: number;
  kierunek: string;
  skrot: string;
  stopien: StopienStudiow;
  formaStudiow: FormaStudiow;
  nabor: string;
  etap: number;
  termin: string;
  dataZatwierdzenia: string | null;
  dataPrzekazania: string | null;
  przyczynaOpoznienia: string | null;
};

export type Powierzenie = {
  id: number;
  prowadzacyId: number;
  godziny: number;
  poZatwierdzeniu: boolean;
  notatka: string | null;
};

export type Pozycja = {
  id: number;
  planId: number;
  kursId: number;
  kod: string;
  kurs: string;
  forma: RodzajZajec;
  godzinyGrupy: number;
  studenci: number;
  grupy: number;
  grupyReczne: boolean;
  notatka: string | null;
  powierzenia: Powierzenie[];
};

export type Rozliczenie = {
  id: number;
  grupa: string;
  stanowisko: Stanowisko;
  etat: number;
  pensumBazowe: number;
  pensum: number;
  prog: number;
  progGodzin: number;
  limit: number;
  zgodaProrektora: boolean;
  znizki: number;
  inne: Record<RodzajSemestru, number>;
};

export type Osoba = {
  id: number;
  tytul: string | null;
  imie: string;
  nazwisko: string;
  email: string;
  katedra: string | null;
  wydzialId: number;
  nauczyciel: boolean;
  rozliczenie: Rozliczenie | null;
  pozaWydzialem: Record<RodzajSemestru, number>;
};

export type Preferencja = {
  prowadzacyId: number;
  kursId: number | null;
  forma: RodzajZajec | null;
  opis: string | null;
};

export type Obsada = {
  semestry: Semestr[];
  plany: Plan[];
  pozycje: Pozycja[];
  osoby: Osoba[];
  kompetencje: Record<number, number[]>;
  preferencje: Preferencja[];
};

export type PozycjaPropozycji = {
  id: number;
  powierzenieId: number | null;
  kod: string;
  kurs: string;
  forma: RodzajZajec;
  godziny: number;
};

export type Propozycja = {
  id: number;
  prowadzacyId: number;
  numer: number;
  status: StatusPropozycji;
  token: string;
  wyslana: string;
  termin: string;
  poTerminie: boolean;
  akceptacja: string | null;
  przypomnienie: string | null;
  aktualna: boolean;
};
