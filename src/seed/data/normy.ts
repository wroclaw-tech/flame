import type { GrupaPracownicza, Stanowisko } from "./typy";

export type NormaPensum = {
  grupaPracownicza: GrupaPracownicza;
  stanowisko: Stanowisko;
  pensumEtatowe: number;
  progZgodyProcent: number;
  limitMaksProcent: number;
  minPensumPoZnizkachProcent: string;
};

const badawczoDydaktyczna = { progZgodyProcent: 125, limitMaksProcent: 220, minPensumPoZnizkachProcent: "50.00" };
const dydaktyczna = { progZgodyProcent: 150, limitMaksProcent: 200, minPensumPoZnizkachProcent: "66.67" };

export const normyPensum: NormaPensum[] = [
  { grupaPracownicza: "badawczoDydaktyczna", stanowisko: "profesor", pensumEtatowe: 180, ...badawczoDydaktyczna },
  {
    grupaPracownicza: "badawczoDydaktyczna",
    stanowisko: "profesorUczelni",
    pensumEtatowe: 240,
    ...badawczoDydaktyczna,
  },
  { grupaPracownicza: "badawczoDydaktyczna", stanowisko: "adiunkt", pensumEtatowe: 240, ...badawczoDydaktyczna },
  { grupaPracownicza: "badawczoDydaktyczna", stanowisko: "asystent", pensumEtatowe: 240, ...badawczoDydaktyczna },
  { grupaPracownicza: "dydaktyczna", stanowisko: "profesorUczelni", pensumEtatowe: 360, ...dydaktyczna },
  { grupaPracownicza: "dydaktyczna", stanowisko: "adiunkt", pensumEtatowe: 360, ...dydaktyczna },
  { grupaPracownicza: "dydaktyczna", stanowisko: "asystent", pensumEtatowe: 360, ...dydaktyczna },
  { grupaPracownicza: "dydaktyczna", stanowisko: "starszyWykladowca", pensumEtatowe: 360, ...dydaktyczna },
  { grupaPracownicza: "dydaktyczna", stanowisko: "wykladowca", pensumEtatowe: 360, ...dydaktyczna },
  { grupaPracownicza: "dydaktyczna", stanowisko: "lektor", pensumEtatowe: 540, ...dydaktyczna, limitMaksProcent: 165 },
  {
    grupaPracownicza: "dydaktyczna",
    stanowisko: "instruktor",
    pensumEtatowe: 540,
    ...dydaktyczna,
    limitMaksProcent: 165,
  },
];
