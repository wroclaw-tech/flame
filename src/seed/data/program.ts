import type { FormaStudiow, RodzajZajec, StopienStudiow } from "./typy";

export type Kierunek = { wydzial: string; skrot: string; nazwa: string };

export type Kurs = {
  kod: string;
  nazwa: string;
  punktyEcts: number;
  ogolny?: boolean;
  formy: Partial<Record<RodzajZajec, number>>;
};

export type PlanStudiow = {
  klucz: string;
  kierunek: string;
  stopien: StopienStudiow;
  formaStudiow: FormaStudiow;
  obowiazujeOd: string;
  liczbaEtapow: number;
  kursyEtapow: Record<number, string[]>;
};

export const kierunki: Kierunek[] = [
  { wydzial: "W4N", skrot: "IST", nazwa: "Informatyka Stosowana" },
  { wydzial: "W4N", skrot: "INS", nazwa: "Inżynieria Systemów" },
  { wydzial: "W8N", skrot: "IZ", nazwa: "Inżynieria Zarządzania" },
];

export const kursy: Kurs[] = [
  { kod: "INZ001101", nazwa: "Wstęp do programowania", punktyEcts: 6, formy: { W: 30, L: 15 } },
  { kod: "INZ001102", nazwa: "Matematyka dyskretna", punktyEcts: 5, formy: { W: 30, C: 30 } },
  { kod: "INZ002101", nazwa: "Algorytmy i struktury danych", punktyEcts: 6, formy: { W: 30, L: 30 } },
  { kod: "INZ002102", nazwa: "Programowanie obiektowe", punktyEcts: 6, formy: { W: 30, L: 30 } },
  { kod: "INZ003101", nazwa: "Paradygmaty programowania", punktyEcts: 5, formy: { W: 30, L: 30 } },
  { kod: "INZ003102", nazwa: "Sieci komputerowe", punktyEcts: 4, formy: { W: 30, L: 15 } },
  { kod: "INZ003103", nazwa: "Programowanie systemów webowych", punktyEcts: 5, formy: { W: 30, P: 30 } },
  { kod: "INZ003104", nazwa: "Rachunek prawdopodobieństwa i statystyka", punktyEcts: 4, formy: { W: 30, C: 30 } },
  { kod: "INZ003201", nazwa: "Bazy danych", punktyEcts: 5, formy: { W: 30, L: 15 } },
  { kod: "INZ004101", nazwa: "Inżynieria oprogramowania", punktyEcts: 5, formy: { W: 30, P: 30 } },
  { kod: "INZ004102", nazwa: "Systemy operacyjne", punktyEcts: 5, formy: { W: 30, L: 30 } },
  { kod: "INZ004103", nazwa: "Grafika komputerowa", punktyEcts: 4, formy: { W: 30, L: 15 } },
  { kod: "INZ004104", nazwa: "Metody numeryczne", punktyEcts: 4, formy: { W: 30, C: 30 } },
  { kod: "INZ005101", nazwa: "Sztuczna inteligencja", punktyEcts: 5, formy: { W: 30, L: 30 } },
  { kod: "INZ005102", nazwa: "Projekt zespołowy", punktyEcts: 6, formy: { P: 30 } },
  { kod: "INZ005103", nazwa: "Ochrona własności intelektualnej", punktyEcts: 1, ogolny: true, formy: { W: 15 } },
  { kod: "INZ021101", nazwa: "Zaawansowane systemy baz danych", punktyEcts: 5, formy: { W: 30, L: 30 } },
  { kod: "INZ021102", nazwa: "Metody uczenia maszynowego", punktyEcts: 5, formy: { W: 30, S: 15 } },
  { kod: "ZAR002101", nazwa: "Podstawy zarządzania", punktyEcts: 4, formy: { W: 30, C: 30 } },
  { kod: "ZAR002102", nazwa: "Badania operacyjne", punktyEcts: 5, formy: { W: 30, L: 15 } },
];

export const planyStudiow: PlanStudiow[] = [
  {
    klucz: "IST-I-S",
    kierunek: "IST",
    stopien: "I",
    formaStudiow: "stacjonarne",
    obowiazujeOd: "2024/25",
    liczbaEtapow: 7,
    kursyEtapow: {
      3: ["INZ003101", "INZ003102", "INZ003103", "INZ003104", "INZ003201"],
      4: ["INZ004101", "INZ004102", "INZ004103", "INZ004104"],
      5: ["INZ005101", "INZ005102", "INZ005103"],
    },
  },
  {
    klucz: "IST-II-S",
    kierunek: "IST",
    stopien: "II",
    formaStudiow: "stacjonarne",
    obowiazujeOd: "2026/27",
    liczbaEtapow: 3,
    kursyEtapow: { 1: ["INZ021101", "INZ021102"] },
  },
  {
    klucz: "INS-I-S",
    kierunek: "INS",
    stopien: "I",
    formaStudiow: "stacjonarne",
    obowiazujeOd: "2026/27",
    liczbaEtapow: 7,
    kursyEtapow: { 1: ["INZ001101", "INZ001102"], 2: ["INZ002101", "INZ002102"] },
  },
  {
    klucz: "IZ-I-S",
    kierunek: "IZ",
    stopien: "I",
    formaStudiow: "stacjonarne",
    obowiazujeOd: "2026/27",
    liczbaEtapow: 7,
    kursyEtapow: { 2: ["ZAR002101", "ZAR002102"] },
  },
];
