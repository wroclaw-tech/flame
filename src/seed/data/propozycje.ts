import { zaDni } from "./daty";
import { kluczPlanu } from "./powierzenia";
import type {
  KanalOdpowiedzi,
  RodzajOdpowiedzi,
  RodzajZajec,
  SposobRozwiazania,
  StatusPropozycji,
  ZadanieZmiany,
} from "./typy";

export type Pozycja = {
  plan: string;
  kurs: string;
  forma: RodzajZajec;
  liczbaGodzin: number;
  bezPowierzenia?: boolean;
};

type OdwolanieDoPozycji = { kurs: string; forma: RodzajZajec };

export type Odpowiedz = {
  dataOtrzymania: string;
  kanal: KanalOdpowiedzi;
  rodzaj?: RodzajOdpowiedzi;
  tresc?: string;
  zgodaNaPrzekroczenie?: boolean;
  uwagi?: (OdwolanieDoPozycji & { zadanie: ZadanieZmiany })[];
  analizaAi?: {
    rozpoznanyRodzaj: RodzajOdpowiedzi;
    pewnosc: string;
    wymagaWeryfikacji: boolean;
    zweryfikowana: boolean;
    pozycje: OdwolanieDoPozycji[];
  };
  rozwiazanie?: {
    dataRozwiazania: string;
    sposob: SposobRozwiazania;
    uzasadnienie?: string;
    nowaWersja?: number;
  };
};

export type Wersja = {
  numer: number;
  dataWyslania: string;
  terminOdpowiedzi: string;
  status: StatusPropozycji;
  dataAkceptacji?: string;
  dodatkowaInformacja?: string;
  token?: string;
  pozycje: Pozycja[];
  odpowiedzi?: Odpowiedz[];
};

export type Propozycja = { prowadzacy: string; semestr: string; wersje: Wersja[] };

const ist2025z = kluczPlanu("IST-I-S nabór 2025", "2026/27-Z");
const ist2024z = kluczPlanu("IST-I-S nabór 2024", "2026/27-Z");
const ins2026z = kluczPlanu("INS-I-S nabór 2026", "2026/27-Z");
const ist2_2026z = kluczPlanu("IST-II-S nabór 2026", "2026/27-Z");
const ist2025l = kluczPlanu("IST-I-S nabór 2025", "2026/27-L");

const ins2026l = kluczPlanu("INS-I-S nabór 2026", "2026/27-L");

const zimowaWysylka = { dataWyslania: "2026-10-02T09:00:00+02:00", terminOdpowiedzi: "2026-10-09" };
const letniaWysylka = { dataWyslania: "2026-12-01T09:00:00+01:00", terminOdpowiedzi: "2026-12-08" };
const otwartaWysylka = { dataWyslania: `${zaDni(-1)}T09:00:00+01:00`, terminOdpowiedzi: zaDni(14) };

export const tokeny = {
  otwarta: "00000000-0000-4000-8000-000000000001",
  otwartaZeZgoda: "00000000-0000-4000-8000-000000000002",
  zastapiona: "00000000-0000-4000-8000-000000000003",
  poTerminie: "00000000-0000-4000-8000-000000000004",
};

export const propozycje: Propozycja[] = [
  {
    prowadzacy: "anna.kowalska@pwr.edu.pl",
    semestr: "2026/27-Z",
    wersje: [
      {
        numer: 1,
        ...zimowaWysylka,
        status: "rozwiazana",
        pozycje: [
          { plan: ist2025z, kurs: "INZ003201", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003103", forma: "P", liczbaGodzin: 60, bezPowierzenia: true },
          { plan: ist2025z, kurs: "INZ003101", forma: "L", liczbaGodzin: 30 },
        ],
        odpowiedzi: [
          {
            dataOtrzymania: "2026-10-05T14:12:00+02:00",
            kanal: "formularz",
            rodzaj: "prosbaOZmiane",
            tresc:
              "Nie mogę prowadzić projektu z PSW – w tym semestrze mam urlop naukowy w czwartki. Chętnie przejmę w zamian dodatkową grupę laboratorium z Paradygmatów programowania.",
            uwagi: [{ kurs: "INZ003103", forma: "P", zadanie: "rezygnacja" }],
            analizaAi: {
              rozpoznanyRodzaj: "prosbaOZmiane",
              pewnosc: "0.94",
              wymagaWeryfikacji: false,
              zweryfikowana: true,
              pozycje: [
                { kurs: "INZ003103", forma: "P" },
                { kurs: "INZ003101", forma: "L" },
              ],
            },
            rozwiazanie: {
              dataRozwiazania: "2026-10-06T11:20:00+02:00",
              sposob: "zmianaPowierzen",
              uzasadnienie:
                "Projekt z PSW przejmuje ekspert zewnętrzny; dodano grupę laboratorium z Paradygmatów programowania i dwie grupy laboratorium z Baz danych.",
              nowaWersja: 2,
            },
          },
        ],
      },
      {
        numer: 2,
        dataWyslania: "2026-10-07T09:00:00+02:00",
        terminOdpowiedzi: "2026-10-14",
        status: "zaakceptowana",
        dataAkceptacji: "2026-10-08",
        dodatkowaInformacja: "Uwzględniono rezygnację z projektu z Programowania systemów webowych.",
        pozycje: [
          { plan: ist2025z, kurs: "INZ003201", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003201", forma: "L", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003101", forma: "L", liczbaGodzin: 60 },
        ],
        odpowiedzi: [{ dataOtrzymania: "2026-10-08T08:47:00+02:00", kanal: "formularz", rodzaj: "zgoda" }],
      },
    ],
  },
  {
    prowadzacy: "piotr.nowak@pwr.edu.pl",
    semestr: "2026/27-Z",
    wersje: [
      {
        numer: 1,
        ...zimowaWysylka,
        status: "zaakceptowana",
        dataAkceptacji: "2026-10-03",
        pozycje: [
          { plan: ist2025z, kurs: "INZ003101", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003103", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003103", forma: "P", liczbaGodzin: 60 },
          { plan: ist2024z, kurs: "INZ005101", forma: "L", liczbaGodzin: 60 },
          { plan: ins2026z, kurs: "INZ001102", forma: "W", liczbaGodzin: 30 },
        ],
        odpowiedzi: [{ dataOtrzymania: "2026-10-03T19:02:00+02:00", kanal: "formularz", rodzaj: "zgoda" }],
      },
    ],
  },
  {
    prowadzacy: "adam.lewandowski@pwr.edu.pl",
    semestr: "2026/27-Z",
    wersje: [
      {
        numer: 1,
        ...zimowaWysylka,
        status: "zaakceptowana",
        dataAkceptacji: "2026-10-05",
        pozycje: [
          { plan: ist2025z, kurs: "INZ003102", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003102", forma: "L", liczbaGodzin: 30 },
          { plan: ist2024z, kurs: "INZ005102", forma: "P", liczbaGodzin: 60 },
        ],
        odpowiedzi: [{ dataOtrzymania: "2026-10-05T07:55:00+02:00", kanal: "formularz", rodzaj: "zgoda" }],
      },
    ],
  },
  {
    prowadzacy: "tomasz.wisniewski@pwr.edu.pl",
    semestr: "2026/27-Z",
    wersje: [
      {
        numer: 1,
        ...zimowaWysylka,
        status: "zaakceptowanaMilczaco",
        pozycje: [
          { plan: ist2025z, kurs: "INZ003101", forma: "L", liczbaGodzin: 60 },
          { plan: ist2025z, kurs: "INZ003102", forma: "L", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003201", forma: "L", liczbaGodzin: 30 },
          { plan: ist2024z, kurs: "INZ005101", forma: "L", liczbaGodzin: 60 },
          { plan: ins2026z, kurs: "INZ001101", forma: "L", liczbaGodzin: 30 },
        ],
      },
    ],
  },
  {
    prowadzacy: "ewa.zajac@pwr.edu.pl",
    semestr: "2026/27-Z",
    wersje: [
      {
        numer: 1,
        ...zimowaWysylka,
        status: "zaakceptowana",
        dataAkceptacji: "2026-10-04",
        pozycje: [
          { plan: ist2025z, kurs: "INZ003104", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003104", forma: "C", liczbaGodzin: 30 },
          { plan: ist2024z, kurs: "INZ005103", forma: "W", liczbaGodzin: 15 },
          { plan: ist2024z, kurs: "INZ005102", forma: "P", liczbaGodzin: 60 },
          { plan: ins2026z, kurs: "INZ001101", forma: "L", liczbaGodzin: 45 },
          { plan: ins2026z, kurs: "INZ001102", forma: "C", liczbaGodzin: 60 },
        ],
        odpowiedzi: [{ dataOtrzymania: "2026-10-04T16:30:00+02:00", kanal: "formularz", rodzaj: "zgoda" }],
      },
      {
        numer: 2,
        dataWyslania: "2026-11-05T09:30:00+01:00",
        terminOdpowiedzi: "2026-11-12",
        status: "zaakceptowanaMilczaco",
        dodatkowaInformacja: "Dodano grupę laboratorium z Sieci komputerowych utworzoną po zatwierdzeniu planu.",
        pozycje: [
          { plan: ist2025z, kurs: "INZ003102", forma: "L", liczbaGodzin: 15 },
          { plan: ist2025z, kurs: "INZ003104", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025z, kurs: "INZ003104", forma: "C", liczbaGodzin: 30 },
          { plan: ist2024z, kurs: "INZ005103", forma: "W", liczbaGodzin: 15 },
          { plan: ist2024z, kurs: "INZ005102", forma: "P", liczbaGodzin: 60 },
          { plan: ins2026z, kurs: "INZ001101", forma: "L", liczbaGodzin: 45 },
          { plan: ins2026z, kurs: "INZ001102", forma: "C", liczbaGodzin: 60 },
        ],
      },
    ],
  },
  {
    prowadzacy: "marek.dabrowski@pwr.edu.pl",
    semestr: "2026/27-Z",
    wersje: [
      {
        numer: 1,
        ...zimowaWysylka,
        status: "zaakceptowana",
        dataAkceptacji: "2026-10-02",
        pozycje: [
          { plan: ist2024z, kurs: "INZ005101", forma: "W", liczbaGodzin: 30 },
          { plan: ins2026z, kurs: "INZ001101", forma: "W", liczbaGodzin: 30 },
          { plan: ist2_2026z, kurs: "INZ021101", forma: "W", liczbaGodzin: 30 },
        ],
        odpowiedzi: [{ dataOtrzymania: "2026-10-02T12:14:00+02:00", kanal: "formularz", rodzaj: "zgoda" }],
      },
    ],
  },
  {
    prowadzacy: "michal.kaminski@softwarehouse.pl",
    semestr: "2026/27-Z",
    wersje: [
      {
        numer: 1,
        dataWyslania: "2026-10-07T09:00:00+02:00",
        terminOdpowiedzi: "2026-10-14",
        status: "zaakceptowana",
        dataAkceptacji: "2026-10-07",
        pozycje: [
          { plan: ist2025z, kurs: "INZ003103", forma: "P", liczbaGodzin: 60 },
          { plan: ist2_2026z, kurs: "INZ021101", forma: "L", liczbaGodzin: 30 },
        ],
        odpowiedzi: [
          {
            dataOtrzymania: "2026-10-07T17:41:00+02:00",
            kanal: "email",
            rodzaj: "zgoda",
            tresc: "Dzień dobry, potwierdzam – poprowadzę oba kursy zgodnie z propozycją. Pozdrawiam, Michał Kamiński",
            analizaAi: {
              rozpoznanyRodzaj: "zgoda",
              pewnosc: "0.97",
              wymagaWeryfikacji: false,
              zweryfikowana: false,
              pozycje: [],
            },
          },
        ],
      },
    ],
  },
  {
    prowadzacy: "anna.kowalska@pwr.edu.pl",
    semestr: "2026/27-L",
    wersje: [
      {
        numer: 1,
        ...letniaWysylka,
        status: "zaakceptowana",
        dataAkceptacji: "2026-12-03",
        pozycje: [
          { plan: ist2025l, kurs: "INZ004101", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025l, kurs: "INZ004101", forma: "P", liczbaGodzin: 90 },
        ],
        odpowiedzi: [{ dataOtrzymania: "2026-12-03T10:05:00+01:00", kanal: "formularz", rodzaj: "zgoda" }],
      },
    ],
  },
  {
    prowadzacy: "piotr.nowak@pwr.edu.pl",
    semestr: "2026/27-L",
    wersje: [
      {
        numer: 1,
        ...letniaWysylka,
        status: "rozwiazana",
        token: tokeny.zastapiona,
        pozycje: [
          { plan: ist2025l, kurs: "INZ004102", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025l, kurs: "INZ004102", forma: "L", liczbaGodzin: 60 },
          { plan: ist2025l, kurs: "INZ004103", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025l, kurs: "INZ004103", forma: "L", liczbaGodzin: 15 },
        ],
        odpowiedzi: [
          {
            dataOtrzymania: "2026-12-03T21:18:00+01:00",
            kanal: "email",
            rodzaj: "prosbaOZmiane",
            tresc:
              "Dzień dobry, proszę o zdjęcie wykładu z Grafiki komputerowej – przy obecnym obciążeniu nie dam rady go przygotować. Pozostałe zajęcia akceptuję.",
            uwagi: [{ kurs: "INZ004103", forma: "W", zadanie: "rezygnacja" }],
            analizaAi: {
              rozpoznanyRodzaj: "prosbaOZmiane",
              pewnosc: "0.88",
              wymagaWeryfikacji: false,
              zweryfikowana: true,
              pozycje: [{ kurs: "INZ004103", forma: "W" }],
            },
            rozwiazanie: {
              dataRozwiazania: "2026-12-10T13:00:00+01:00",
              sposob: "odrzucenie",
              uzasadnienie:
                "Zgodnie z kartą przedmiotu wykład z Grafiki komputerowej prowadzi osoba ze stopniem co najmniej doktora habilitowanego. Brakujące godziny dr. inż. Lewandowskiego i dr inż. Zając zostaną uzupełnione nieobsadzonymi grupami laboratorium z Grafiki komputerowej i projektu z Inżynierii oprogramowania.",
              nowaWersja: 2,
            },
          },
        ],
      },
      {
        numer: 2,
        ...otwartaWysylka,
        status: "wyslana",
        token: tokeny.otwartaZeZgoda,
        dodatkowaInformacja: "Prośba o rezygnację z wykładu z Grafiki komputerowej nie została uwzględniona.",
        pozycje: [
          { plan: ist2025l, kurs: "INZ004102", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025l, kurs: "INZ004102", forma: "L", liczbaGodzin: 60 },
          { plan: ist2025l, kurs: "INZ004103", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025l, kurs: "INZ004103", forma: "L", liczbaGodzin: 15 },
        ],
      },
    ],
  },
  {
    prowadzacy: "adam.lewandowski@pwr.edu.pl",
    semestr: "2026/27-L",
    wersje: [
      {
        numer: 1,
        ...letniaWysylka,
        status: "zaakceptowanaMilczaco",
        token: tokeny.poTerminie,
        pozycje: [
          { plan: ist2025l, kurs: "INZ004102", forma: "L", liczbaGodzin: 30 },
          { plan: ist2025l, kurs: "INZ004103", forma: "L", liczbaGodzin: 15 },
        ],
      },
    ],
  },
  {
    prowadzacy: "ewa.zajac@pwr.edu.pl",
    semestr: "2026/27-L",
    wersje: [
      {
        numer: 1,
        ...letniaWysylka,
        status: "zgloszonoUwagi",
        pozycje: [
          { plan: ist2025l, kurs: "INZ004104", forma: "W", liczbaGodzin: 30 },
          { plan: ist2025l, kurs: "INZ004104", forma: "C", liczbaGodzin: 30 },
        ],
        odpowiedzi: [
          {
            dataOtrzymania: "2026-12-07T08:12:00+01:00",
            kanal: "email",
            tresc:
              "Dzień dobry, Metody numeryczne mogę poprowadzić, ale w roku brakuje mi jeszcze 45 godzin do pensum. Czy mogłabym dostać dodatkową grupę projektową z Inżynierii oprogramowania?",
            uwagi: [{ kurs: "INZ004104", forma: "C", zadanie: "innaZmiana" }],
            analizaAi: {
              rozpoznanyRodzaj: "prosbaOZmiane",
              pewnosc: "0.62",
              wymagaWeryfikacji: true,
              zweryfikowana: false,
              pozycje: [{ kurs: "INZ004104", forma: "C" }],
            },
          },
        ],
      },
    ],
  },
  {
    prowadzacy: "tomasz.wisniewski@pwr.edu.pl",
    semestr: "2026/27-L",
    wersje: [
      {
        numer: 1,
        ...otwartaWysylka,
        status: "wyslana",
        token: tokeny.otwarta,
        pozycje: [
          { plan: ist2025l, kurs: "INZ004102", forma: "L", liczbaGodzin: 30 },
          { plan: ins2026l, kurs: "INZ002101", forma: "L", liczbaGodzin: 30 },
        ],
      },
    ],
  },
  {
    prowadzacy: "katarzyna.wojcik@pwr.edu.pl",
    semestr: "2026/27-L",
    wersje: [
      {
        numer: 1,
        ...letniaWysylka,
        status: "zaakceptowana",
        dataAkceptacji: "2026-12-02",
        pozycje: [
          { plan: ins2026l, kurs: "INZ002101", forma: "W", liczbaGodzin: 30 },
          { plan: ins2026l, kurs: "INZ002101", forma: "L", liczbaGodzin: 90 },
          { plan: ins2026l, kurs: "INZ002102", forma: "W", liczbaGodzin: 30 },
          { plan: ins2026l, kurs: "INZ002102", forma: "L", liczbaGodzin: 90 },
        ],
        odpowiedzi: [
          { dataOtrzymania: "2026-12-02T13:20:00+01:00", kanal: "formularz", rodzaj: "zgoda", zgodaNaPrzekroczenie: true },
        ],
      },
    ],
  },
  {
    prowadzacy: "pawel.kaczmarek@pwr.edu.pl",
    semestr: "2026/27-L",
    wersje: [
      {
        numer: 1,
        ...letniaWysylka,
        status: "zaakceptowana",
        dataAkceptacji: "2026-12-04",
        pozycje: [
          { plan: ins2026l, kurs: "INZ002101", forma: "L", liczbaGodzin: 60 },
          { plan: ins2026l, kurs: "INZ002102", forma: "L", liczbaGodzin: 60 },
        ],
        odpowiedzi: [
          { dataOtrzymania: "2026-12-04T18:05:00+01:00", kanal: "formularz", rodzaj: "zgoda", zgodaNaPrzekroczenie: true },
        ],
      },
    ],
  },
];
