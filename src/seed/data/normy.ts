import type { Stanowisko } from "./typy";

export type GrupaPracownicza = "badawczo-dydaktyczna" | "dydaktyczna";

export const grupyPracownicze: {
  nazwa: GrupaPracownicza;
  progZgodyPisemnej: number;
  minPensumPoZnizkach: string;
}[] = [
  { nazwa: "badawczo-dydaktyczna", progZgodyPisemnej: 125, minPensumPoZnizkach: "50.00" },
  { nazwa: "dydaktyczna", progZgodyPisemnej: 150, minPensumPoZnizkach: "66.67" },
];

export type NormaPensum = {
  grupaPracownicza: GrupaPracownicza;
  stanowisko: Stanowisko;
  pensumBazowe: number;
  limitMaksymalny: number;
  limitZeZgodaProrektora?: number;
};

export const kluczNormy = (grupa: GrupaPracownicza, stanowisko: Stanowisko) => `${grupa} ${stanowisko}`;

const badawczoDydaktyczna = {
  grupaPracownicza: "badawczo-dydaktyczna",
  limitMaksymalny: 220,
  limitZeZgodaProrektora: 300,
} as const;
const dydaktyczna = { grupaPracownicza: "dydaktyczna", limitMaksymalny: 200 } as const;

export const normyPensum: NormaPensum[] = [
  { ...badawczoDydaktyczna, stanowisko: "profesor", pensumBazowe: 180 },
  { ...badawczoDydaktyczna, stanowisko: "profesorUczelni", pensumBazowe: 240 },
  { ...badawczoDydaktyczna, stanowisko: "adiunkt", pensumBazowe: 240 },
  { ...badawczoDydaktyczna, stanowisko: "asystent", pensumBazowe: 240 },
  { ...dydaktyczna, stanowisko: "profesor", pensumBazowe: 360 },
  { ...dydaktyczna, stanowisko: "profesorUczelni", pensumBazowe: 360 },
  { ...dydaktyczna, stanowisko: "adiunkt", pensumBazowe: 360 },
  { ...dydaktyczna, stanowisko: "asystent", pensumBazowe: 360 },
  { ...dydaktyczna, stanowisko: "starszyWykladowca", pensumBazowe: 360 },
  { ...dydaktyczna, stanowisko: "wykladowca", pensumBazowe: 360 },
  { ...dydaktyczna, stanowisko: "lektor", pensumBazowe: 540, limitMaksymalny: 165 },
  { ...dydaktyczna, stanowisko: "instruktor", pensumBazowe: 540, limitMaksymalny: 165 },
];
