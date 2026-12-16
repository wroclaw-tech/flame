import type {
  formaStudiow,
  kanalOdpowiedzi,
  podstawaZnizki,
  rodzajInnychGodzin,
  rodzajOdpowiedzi,
  rodzajSemestru,
  rodzajZajec,
  rola,
  sposobRozwiazania,
  stanowisko,
  statusPropozycji,
  statusZgloszenia,
  stopienStudiow,
  zadanieZmiany,
} from "../../db/schema";

type Wartosc<T extends { enumValues: readonly string[] }> = T["enumValues"][number];

export type RodzajZajec = Wartosc<typeof rodzajZajec>;
export type RodzajSemestru = Wartosc<typeof rodzajSemestru>;
export type StopienStudiow = Wartosc<typeof stopienStudiow>;
export type FormaStudiow = Wartosc<typeof formaStudiow>;
export type Stanowisko = Wartosc<typeof stanowisko>;
export type PodstawaZnizki = Wartosc<typeof podstawaZnizki>;
export type RodzajInnychGodzin = Wartosc<typeof rodzajInnychGodzin>;
export type StatusZgloszenia = Wartosc<typeof statusZgloszenia>;
export type Rola = Wartosc<typeof rola>;
export type StatusPropozycji = Wartosc<typeof statusPropozycji>;
export type RodzajOdpowiedzi = Wartosc<typeof rodzajOdpowiedzi>;
export type KanalOdpowiedzi = Wartosc<typeof kanalOdpowiedzi>;
export type ZadanieZmiany = Wartosc<typeof zadanieZmiany>;
export type SposobRozwiazania = Wartosc<typeof sposobRozwiazania>;
