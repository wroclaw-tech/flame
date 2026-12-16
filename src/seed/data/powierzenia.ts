import type { RodzajZajec, StatusZgloszenia } from "./typy";

export type InstancjaPlanu = { oznaczenie: string; planStudiow: string; semestrRozpoczecia: string };

export type Powierzenie = {
  prowadzacy: string;
  liczbaGodzin: number;
  dataModyfikacji?: string;
};

export type ZgloszenieDorobienia = {
  dataZgloszenia: string;
  liczbaGrup: number;
  uzasadnienie: string;
  status: StatusZgloszenia;
};

export type Zapotrzebowanie = {
  kurs: string;
  forma: RodzajZajec;
  liczbaStudentow: number;
  rzeczywistaLiczbaGrup?: number;
  powierzenia: Powierzenie[];
  zgloszenia?: ZgloszenieDorobienia[];
};

export type PlanPowierzen = {
  instancja: string;
  semestr: string;
  dataZatwierdzenia?: string;
  dataPrzekazania?: string;
  przyczynaOpoznienia?: string;
  dataModyfikacji: string;
  zapotrzebowania: Zapotrzebowanie[];
};

export const kluczPlanu = (instancja: string, semestr: string) => `${instancja} ${semestr}`;

const kowalska = "anna.kowalska@pwr.edu.pl";
const nowak = "piotr.nowak@pwr.edu.pl";
const lewandowski = "adam.lewandowski@pwr.edu.pl";
const wisniewski = "tomasz.wisniewski@pwr.edu.pl";
const zajac = "ewa.zajac@pwr.edu.pl";
const dabrowski = "marek.dabrowski@pwr.edu.pl";
const wojcik = "katarzyna.wojcik@pwr.edu.pl";
const kaczmarek = "pawel.kaczmarek@pwr.edu.pl";
const zielinska = "magdalena.zielinska@pwr.edu.pl";
const szymanski = "robert.szymanski@pwr.edu.pl";
const kaminski = "michal.kaminski@softwarehouse.pl";

export const instancjePlanu: InstancjaPlanu[] = [
  { oznaczenie: "IST-I-S nabór 2024", planStudiow: "IST-I-S", semestrRozpoczecia: "2024/25-Z" },
  { oznaczenie: "IST-I-S nabór 2025", planStudiow: "IST-I-S", semestrRozpoczecia: "2025/26-Z" },
  { oznaczenie: "INS-I-S nabór 2026", planStudiow: "INS-I-S", semestrRozpoczecia: "2026/27-Z" },
  { oznaczenie: "IST-II-S nabór 2026", planStudiow: "IST-II-S", semestrRozpoczecia: "2026/27-Z" },
  { oznaczenie: "IZ-I-S nabór 2026", planStudiow: "IZ-I-S", semestrRozpoczecia: "2026/27-Z" },
];

export const planyPowierzen: PlanPowierzen[] = [
  {
    instancja: "IST-I-S nabór 2025",
    semestr: "2026/27-Z",
    dataZatwierdzenia: "2026-10-20",
    dataPrzekazania: "2026-10-21",
    dataModyfikacji: "2026-09-24T10:00:00+02:00",
    zapotrzebowania: [
      { kurs: "INZ003101", forma: "W", liczbaStudentow: 48, powierzenia: [{ prowadzacy: nowak, liczbaGodzin: 30 }] },
      {
        kurs: "INZ003101",
        forma: "L",
        liczbaStudentow: 48,
        powierzenia: [
          { prowadzacy: kowalska, liczbaGodzin: 60, dataModyfikacji: "2026-10-06T11:20:00+02:00" },
          { prowadzacy: wisniewski, liczbaGodzin: 60 },
        ],
      },
      {
        kurs: "INZ003102",
        forma: "W",
        liczbaStudentow: 48,
        powierzenia: [{ prowadzacy: lewandowski, liczbaGodzin: 30 }],
      },
      {
        kurs: "INZ003102",
        forma: "L",
        liczbaStudentow: 48,
        rzeczywistaLiczbaGrup: 5,
        powierzenia: [
          { prowadzacy: lewandowski, liczbaGodzin: 30 },
          { prowadzacy: wisniewski, liczbaGodzin: 30 },
          {
            prowadzacy: zajac,
            liczbaGodzin: 15,
            dataModyfikacji: "2026-11-05T09:10:00+01:00",
          },
        ],
        zgloszenia: [
          {
            dataZgloszenia: "2026-10-28T13:45:00+01:00",
            liczbaGrup: 1,
            uzasadnienie: "Laboratorium sieciowe ma 10 stanowisk – grupy 12-osobowe nie mieszczą się w sali.",
            status: "zrealizowane",
          },
        ],
      },
      { kurs: "INZ003103", forma: "W", liczbaStudentow: 48, powierzenia: [{ prowadzacy: nowak, liczbaGodzin: 30 }] },
      {
        kurs: "INZ003103",
        forma: "P",
        liczbaStudentow: 48,
        powierzenia: [
          { prowadzacy: kaminski, liczbaGodzin: 60, dataModyfikacji: "2026-10-06T11:20:00+02:00" },
          { prowadzacy: nowak, liczbaGodzin: 60 },
        ],
      },
      { kurs: "INZ003104", forma: "W", liczbaStudentow: 48, powierzenia: [{ prowadzacy: zajac, liczbaGodzin: 30 }] },
      { kurs: "INZ003104", forma: "C", liczbaStudentow: 48, powierzenia: [{ prowadzacy: zajac, liczbaGodzin: 30 }] },
      { kurs: "INZ003201", forma: "W", liczbaStudentow: 48, powierzenia: [{ prowadzacy: kowalska, liczbaGodzin: 30 }] },
      {
        kurs: "INZ003201",
        forma: "L",
        liczbaStudentow: 48,
        powierzenia: [
          { prowadzacy: kowalska, liczbaGodzin: 30, dataModyfikacji: "2026-10-06T11:20:00+02:00" },
          { prowadzacy: wisniewski, liczbaGodzin: 30 },
        ],
      },
    ],
  },
  {
    instancja: "IST-I-S nabór 2024",
    semestr: "2026/27-Z",
    dataZatwierdzenia: "2026-10-19",
    dataPrzekazania: "2026-10-21",
    dataModyfikacji: "2026-09-22T14:30:00+02:00",
    zapotrzebowania: [
      {
        kurs: "INZ005101",
        forma: "W",
        liczbaStudentow: 40,
        powierzenia: [{ prowadzacy: dabrowski, liczbaGodzin: 30 }],
      },
      {
        kurs: "INZ005101",
        forma: "L",
        liczbaStudentow: 40,
        powierzenia: [
          { prowadzacy: nowak, liczbaGodzin: 60 },
          { prowadzacy: wisniewski, liczbaGodzin: 60 },
        ],
        zgloszenia: [
          {
            dataZgloszenia: "2026-12-10T10:20:00+01:00",
            liczbaGrup: 1,
            uzasadnienie:
              "Sześciu studentów powtarzających kurs po urlopie dziekańskim nie mieści się w istniejących grupach.",
            status: "oczekujace",
          },
        ],
      },
      { kurs: "INZ005103", forma: "W", liczbaStudentow: 40, powierzenia: [{ prowadzacy: zajac, liczbaGodzin: 15 }] },
      {
        kurs: "INZ005102",
        forma: "P",
        liczbaStudentow: 40,
        powierzenia: [
          { prowadzacy: zajac, liczbaGodzin: 60 },
          { prowadzacy: lewandowski, liczbaGodzin: 60 },
        ],
      },
    ],
  },
  {
    instancja: "INS-I-S nabór 2026",
    semestr: "2026/27-Z",
    dataZatwierdzenia: "2026-10-21",
    dataPrzekazania: "2026-10-21",
    dataModyfikacji: "2026-09-29T09:00:00+02:00",
    zapotrzebowania: [
      {
        kurs: "INZ001101",
        forma: "W",
        liczbaStudentow: 55,
        powierzenia: [{ prowadzacy: dabrowski, liczbaGodzin: 30 }],
      },
      {
        kurs: "INZ001101",
        forma: "L",
        liczbaStudentow: 55,
        powierzenia: [
          { prowadzacy: zajac, liczbaGodzin: 45 },
          { prowadzacy: wisniewski, liczbaGodzin: 30 },
        ],
      },
      { kurs: "INZ001102", forma: "W", liczbaStudentow: 55, powierzenia: [{ prowadzacy: nowak, liczbaGodzin: 30 }] },
      { kurs: "INZ001102", forma: "C", liczbaStudentow: 55, powierzenia: [{ prowadzacy: zajac, liczbaGodzin: 60 }] },
    ],
  },
  {
    instancja: "IST-II-S nabór 2026",
    semestr: "2026/27-Z",
    przyczynaOpoznienia:
      "Brak prowadzącego z kompetencjami do kursu Metody uczenia maszynowego – trwa nabór eksperta zewnętrznego.",
    dataModyfikacji: "2026-10-02T08:30:00+02:00",
    zapotrzebowania: [
      {
        kurs: "INZ021101",
        forma: "W",
        liczbaStudentow: 32,
        powierzenia: [{ prowadzacy: dabrowski, liczbaGodzin: 30 }],
      },
      { kurs: "INZ021101", forma: "L", liczbaStudentow: 32, powierzenia: [{ prowadzacy: kaminski, liczbaGodzin: 30 }] },
      { kurs: "INZ021102", forma: "W", liczbaStudentow: 32, powierzenia: [] },
      { kurs: "INZ021102", forma: "S", liczbaStudentow: 32, powierzenia: [] },
    ],
  },
  {
    instancja: "IST-I-S nabór 2025",
    semestr: "2026/27-L",
    dataModyfikacji: "2026-11-25T10:00:00+01:00",
    zapotrzebowania: [
      { kurs: "INZ004101", forma: "W", liczbaStudentow: 48, powierzenia: [{ prowadzacy: kowalska, liczbaGodzin: 30 }] },
      { kurs: "INZ004101", forma: "P", liczbaStudentow: 48, powierzenia: [{ prowadzacy: kowalska, liczbaGodzin: 90 }] },
      { kurs: "INZ004102", forma: "W", liczbaStudentow: 48, powierzenia: [{ prowadzacy: nowak, liczbaGodzin: 30 }] },
      {
        kurs: "INZ004102",
        forma: "L",
        liczbaStudentow: 48,
        powierzenia: [
          { prowadzacy: nowak, liczbaGodzin: 60 },
          { prowadzacy: lewandowski, liczbaGodzin: 30 },
          { prowadzacy: wisniewski, liczbaGodzin: 30, dataModyfikacji: "2026-12-10T15:00:00+01:00" },
        ],
      },
      { kurs: "INZ004103", forma: "W", liczbaStudentow: 48, powierzenia: [{ prowadzacy: nowak, liczbaGodzin: 30 }] },
      {
        kurs: "INZ004103",
        forma: "L",
        liczbaStudentow: 48,
        powierzenia: [
          { prowadzacy: nowak, liczbaGodzin: 15 },
          { prowadzacy: lewandowski, liczbaGodzin: 15 },
        ],
      },
      { kurs: "INZ004104", forma: "W", liczbaStudentow: 48, powierzenia: [{ prowadzacy: zajac, liczbaGodzin: 30 }] },
      { kurs: "INZ004104", forma: "C", liczbaStudentow: 48, powierzenia: [{ prowadzacy: zajac, liczbaGodzin: 30 }] },
    ],
  },
  {
    instancja: "INS-I-S nabór 2026",
    semestr: "2026/27-L",
    dataZatwierdzenia: "2026-12-08",
    dataPrzekazania: "2026-12-09",
    dataModyfikacji: "2026-11-27T12:00:00+01:00",
    zapotrzebowania: [
      { kurs: "INZ002101", forma: "W", liczbaStudentow: 52, powierzenia: [{ prowadzacy: wojcik, liczbaGodzin: 30 }] },
      {
        kurs: "INZ002101",
        forma: "L",
        liczbaStudentow: 52,
        rzeczywistaLiczbaGrup: 6,
        powierzenia: [
          { prowadzacy: wojcik, liczbaGodzin: 90 },
          { prowadzacy: kaczmarek, liczbaGodzin: 60 },
          { prowadzacy: wisniewski, liczbaGodzin: 30, dataModyfikacji: "2026-12-14T10:30:00+01:00" },
        ],
        zgloszenia: [
          {
            dataZgloszenia: "2026-12-11T09:15:00+01:00",
            liczbaGrup: 1,
            uzasadnienie: "Na kurs zapisali się studenci z wznowienia – grupy przekraczają liczbę stanowisk w laboratorium.",
            status: "zrealizowane",
          },
        ],
      },
      { kurs: "INZ002102", forma: "W", liczbaStudentow: 52, powierzenia: [{ prowadzacy: wojcik, liczbaGodzin: 30 }] },
      {
        kurs: "INZ002102",
        forma: "L",
        liczbaStudentow: 52,
        powierzenia: [
          { prowadzacy: wojcik, liczbaGodzin: 90 },
          { prowadzacy: kaczmarek, liczbaGodzin: 60 },
        ],
      },
    ],
  },
  {
    instancja: "IZ-I-S nabór 2026",
    semestr: "2026/27-L",
    dataModyfikacji: "2026-12-03T11:00:00+01:00",
    zapotrzebowania: [
      {
        kurs: "ZAR002101",
        forma: "W",
        liczbaStudentow: 60,
        powierzenia: [{ prowadzacy: zielinska, liczbaGodzin: 60 }],
      },
      {
        kurs: "ZAR002101",
        forma: "C",
        liczbaStudentow: 60,
        powierzenia: [{ prowadzacy: zielinska, liczbaGodzin: 30 }],
      },
      { kurs: "ZAR002102", forma: "W", liczbaStudentow: 60, powierzenia: [] },
      {
        kurs: "ZAR002102",
        forma: "L",
        liczbaStudentow: 60,
        powierzenia: [{ prowadzacy: szymanski, liczbaGodzin: 60 }],
      },
    ],
  },
];
