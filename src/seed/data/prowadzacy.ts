import type { GrupaPracownicza } from "./normy";
import type { PodstawaZnizki, RodzajInnychGodzin, RodzajSemestru, RodzajZajec, Stanowisko } from "./typy";

type Osoba = {
  wydzial: string;
  tytul?: string;
  imie: string;
  nazwisko: string;
  adresEmail: string;
  katedra?: string;
  kompetencje: string[];
};

export type RoczneRozliczenie = {
  rok: string;
  grupaPracownicza: GrupaPracownicza;
  stanowisko: Stanowisko;
  wymiarEtatu: string;
  zgodaProrektora?: boolean;
  znizki?: { podstawa: PodstawaZnizki; opis?: string; liczbaGodzin: number }[];
  inneGodziny?: { semestr: RodzajSemestru; rodzaj: RodzajInnychGodzin; opis?: string; liczbaGodzin: number }[];
};

export type NauczycielAkademicki = Osoba & { numerPracownika: string; rozliczenia: RoczneRozliczenie[] };
export type EkspertZewnetrzny = Osoba & { numerUmowy?: string };

export type Preferencja = {
  prowadzacy: string;
  semestr: string;
  kurs?: string;
  preferowanaForma?: RodzajZajec;
  opisDostepnosci?: string;
  dataZgloszenia: string;
};

export const nauczyciele: NauczycielAkademicki[] = [
  {
    wydzial: "W4N",
    tytul: "dr inż.",
    imie: "Anna",
    nazwisko: "Kowalska",
    adresEmail: "anna.kowalska@flame.test",
    numerPracownika: "104215",
    kompetencje: ["INZ003101", "INZ003103", "INZ003201", "INZ004101"],
    rozliczenia: [
      { rok: "2026/27", grupaPracownicza: "badawczo-dydaktyczna", stanowisko: "adiunkt", wymiarEtatu: "1.00" },
    ],
  },
  {
    wydzial: "W4N",
    tytul: "dr hab. inż.",
    imie: "Piotr",
    nazwisko: "Nowak",
    adresEmail: "piotr.nowak@flame.test",
    numerPracownika: "098734",
    kompetencje: ["INZ001102", "INZ003101", "INZ003103", "INZ004102", "INZ004103", "INZ005101"],
    rozliczenia: [
      { rok: "2026/27", grupaPracownicza: "badawczo-dydaktyczna", stanowisko: "adiunkt", wymiarEtatu: "1.00" },
    ],
  },
  {
    wydzial: "W4N",
    tytul: "dr inż.",
    imie: "Adam",
    nazwisko: "Lewandowski",
    adresEmail: "adam.lewandowski@flame.test",
    numerPracownika: "101562",
    kompetencje: ["INZ003102", "INZ004102", "INZ004103", "INZ005102"],
    rozliczenia: [
      {
        rok: "2026/27",
        grupaPracownicza: "badawczo-dydaktyczna",
        stanowisko: "adiunkt",
        wymiarEtatu: "1.00",
        znizki: [{ podstawa: "pelnionaFunkcja", opis: "Prodziekan ds. kształcenia", liczbaGodzin: 60 }],
      },
    ],
  },
  {
    wydzial: "W4N",
    tytul: "mgr inż.",
    imie: "Tomasz",
    nazwisko: "Wiśniewski",
    adresEmail: "tomasz.wisniewski@flame.test",
    numerPracownika: "112087",
    kompetencje: ["INZ001101", "INZ002101", "INZ003101", "INZ003102", "INZ003201", "INZ004102", "INZ005101"],
    rozliczenia: [
      { rok: "2026/27", grupaPracownicza: "badawczo-dydaktyczna", stanowisko: "asystent", wymiarEtatu: "1.00" },
    ],
  },
  {
    wydzial: "W4N",
    tytul: "dr inż.",
    imie: "Ewa",
    nazwisko: "Zając",
    adresEmail: "ewa.zajac@flame.test",
    numerPracownika: "100948",
    kompetencje: [
      "INZ001101",
      "INZ001102",
      "INZ003102",
      "INZ003104",
      "INZ004101",
      "INZ004104",
      "INZ005102",
      "INZ005103",
    ],
    rozliczenia: [
      { rok: "2026/27", grupaPracownicza: "dydaktyczna", stanowisko: "starszyWykladowca", wymiarEtatu: "1.00" },
    ],
  },
  {
    wydzial: "W4N",
    tytul: "prof. dr hab. inż.",
    imie: "Marek",
    nazwisko: "Dąbrowski",
    adresEmail: "marek.dabrowski@flame.test",
    numerPracownika: "087301",
    kompetencje: ["INZ001101", "INZ005101", "INZ021101"],
    rozliczenia: [
      {
        rok: "2026/27",
        grupaPracownicza: "badawczo-dydaktyczna",
        stanowisko: "profesor",
        wymiarEtatu: "1.00",
        znizki: [
          { podstawa: "pelnionaFunkcja", opis: "Dziekan Wydziału", liczbaGodzin: 90 },
          { podstawa: "osiagnieciaNaukowe", opis: "Kierownik projektu NCN OPUS", liczbaGodzin: 30 },
        ],
      },
    ],
  },
  {
    wydzial: "W4N",
    tytul: "dr inż.",
    imie: "Katarzyna",
    nazwisko: "Wójcik",
    adresEmail: "katarzyna.wojcik@flame.test",
    numerPracownika: "115320",
    kompetencje: ["INZ002101", "INZ002102", "INZ004103"],
    rozliczenia: [
      { rok: "2026/27", grupaPracownicza: "badawczo-dydaktyczna", stanowisko: "adiunkt", wymiarEtatu: "0.50" },
    ],
  },
  {
    wydzial: "W4N",
    tytul: "dr inż.",
    imie: "Paweł",
    nazwisko: "Kaczmarek",
    adresEmail: "pawel.kaczmarek@flame.test",
    numerPracownika: "116044",
    kompetencje: ["INZ002101", "INZ002102", "INZ004103"],
    rozliczenia: [
      {
        rok: "2026/27",
        grupaPracownicza: "badawczo-dydaktyczna",
        stanowisko: "adiunkt",
        wymiarEtatu: "0.25",
        zgodaProrektora: true,
      },
    ],
  },
  {
    wydzial: "W8N",
    tytul: "dr",
    imie: "Magdalena",
    nazwisko: "Zielińska",
    adresEmail: "magdalena.zielinska@flame.test",
    numerPracownika: "103871",
    kompetencje: ["ZAR002101", "ZAR002102"],
    rozliczenia: [
      { rok: "2026/27", grupaPracownicza: "badawczo-dydaktyczna", stanowisko: "adiunkt", wymiarEtatu: "1.00" },
    ],
  },
  {
    wydzial: "W8N",
    tytul: "mgr inż.",
    imie: "Robert",
    nazwisko: "Szymański",
    adresEmail: "robert.szymanski@flame.test",
    numerPracownika: "114209",
    kompetencje: ["ZAR002102"],
    rozliczenia: [
      { rok: "2026/27", grupaPracownicza: "badawczo-dydaktyczna", stanowisko: "asystent", wymiarEtatu: "1.00" },
    ],
  },
];

export const eksperci: EkspertZewnetrzny[] = [
  {
    wydzial: "W4N",
    tytul: "mgr inż.",
    imie: "Michał",
    nazwisko: "Kamiński",
    adresEmail: "michal.kaminski@softwarehouse.pl",
    numerUmowy: "UZ/W4N/2026/0142",
    kompetencje: ["INZ003103", "INZ021101"],
  },
];

export const preferencje: Preferencja[] = [
  {
    prowadzacy: "anna.kowalska@flame.test",
    semestr: "2026/27-Z",
    kurs: "INZ003101",
    preferowanaForma: "L",
    dataZgloszenia: "2026-06-10T10:15:00+02:00",
  },
  {
    prowadzacy: "tomasz.wisniewski@flame.test",
    semestr: "2026/27-Z",
    kurs: "INZ003102",
    preferowanaForma: "L",
    dataZgloszenia: "2026-06-12T08:40:00+02:00",
  },
  {
    prowadzacy: "piotr.nowak@flame.test",
    semestr: "2026/27-L",
    opisDostepnosci: "Zajęcia tylko we wtorki i czwartki – w pozostałe dni prowadzę projekt badawczy.",
    dataZgloszenia: "2026-11-14T12:05:00+01:00",
  },
  {
    prowadzacy: "ewa.zajac@flame.test",
    semestr: "2026/27-L",
    kurs: "INZ004101",
    preferowanaForma: "P",
    dataZgloszenia: "2026-11-18T09:30:00+01:00",
  },
];
