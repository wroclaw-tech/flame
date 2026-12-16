import type {
  Osoba,
  Plan,
  PodstawaZnizki,
  RodzajInnychGodzin,
  RodzajOdpowiedzi,
  RodzajZajec,
  Rola,
  Stanowisko,
  StatusPropozycji,
  StatusZgloszenia,
  ZadanieZmiany,
} from "./typy";

export const FORMY: Record<RodzajZajec, string> = {
  W: "wykład",
  C: "ćwiczenia",
  L: "laboratorium",
  P: "projekt",
  S: "seminarium",
};
export const KOLEJNOSC_FORM: RodzajZajec[] = ["W", "C", "L", "P", "S"];

export const ROLE: Record<Rola, string> = {
  osobaDokonujacaPowierzen: "osoba dokonująca powierzeń",
  prowadzacy: "prowadzący",
  pracownikDzialuKsztalcenia: "dział kształcenia",
  administrator: "administrator",
};

export const STANOWISKA: Record<Stanowisko, string> = {
  profesor: "profesor",
  profesorUczelni: "profesor uczelni",
  adiunkt: "adiunkt",
  asystent: "asystent",
  starszyWykladowca: "starszy wykładowca",
  wykladowca: "wykładowca",
  lektor: "lektor",
  instruktor: "instruktor",
};

export const ZNIZKI: Record<PodstawaZnizki, string> = {
  pelnionaFunkcja: "pełniona funkcja",
  osiagnieciaNaukowe: "osiągnięcia naukowe",
  wazneZadaniaUczelni: "ważne zadania dla Uczelni",
  inna: "inna",
};

export const INNE_GODZINY: Record<RodzajInnychGodzin, string> = {
  pracaDyplomowa: "prace dyplomowe",
  opiekaNadDoktorantami: "opieka nad doktorantami",
  inne: "inne zajęcia",
};

export const STATUSY_PROPOZYCJI: Record<StatusPropozycji, string> = {
  wyslana: "wysłana",
  zaakceptowana: "zaakceptowana",
  zaakceptowanaMilczaco: "zaakceptowana milcząco",
  zgloszonoUwagi: "zgłoszono uwagi",
  rozwiazana: "rozwiązana",
};

export const STATUSY_ZGLOSZEN: Record<StatusZgloszenia, string> = {
  oczekujace: "oczekuje",
  zrealizowane: "zrealizowane",
  odrzucone: "odrzucone",
};

export const ZADANIA: Record<ZadanieZmiany, string> = {
  rezygnacja: "rezygnuję",
  zmianaLiczbyGodzin: "zmiana liczby godzin",
  innaZmiana: "inna zmiana",
};

export const RODZAJE_ODPOWIEDZI: Record<RodzajOdpowiedzi, string> = {
  zgoda: "zgoda",
  odmowa: "odmowa",
  prosbaOZmiane: "prośba o zmianę",
};

export const data = (d: string | Date | null | undefined) => {
  if (!d) return "–";
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d.split("-").reverse().join(".");
  return new Date(d).toLocaleDateString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Warsaw",
  });
};

export const dataCzas = (d: string | Date) =>
  `${data(new Date(d))} ${new Date(d).toLocaleTimeString("pl-PL", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Warsaw",
  })}`;

export const dzisiaj = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });

export const zaDni = (dni: number) =>
  new Date(Date.now() + dni * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });

export const h = (godziny: number) => `${godziny.toLocaleString("pl-PL")} h`;

export const osoba = (o: Pick<Osoba, "tytul" | "imie" | "nazwisko">) =>
  [o.tytul, o.imie === "–" ? null : o.imie, o.nazwisko].filter(Boolean).join(" ");

export const nazwiskoImie = (o: Pick<Osoba, "imie" | "nazwisko">) =>
  o.imie === "–" ? o.nazwisko : `${o.nazwisko} ${o.imie}`;

export const nazwaPlanu = (p: Plan) =>
  `${p.skrot} ${p.stopien} st. · ${p.nabor.replace(/^.*?(nabór)/, "$1")} · sem. ${p.etap}`;

export function odmiana(n: number, jeden: string, kilka: string, wiele: string) {
  if (n === 1) return `1 ${jeden}`;
  const d = n % 10;
  const s = n % 100;
  return `${n.toLocaleString("pl-PL")} ${d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele}`;
}

const uprosc = (t: string) =>
  t
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

export const pasuje = (szukane: string, ...pola: (string | null | undefined)[]) => {
  const calosc = uprosc(pola.filter(Boolean).join(" "));
  return uprosc(szukane)
    .split(/\s+/)
    .every((s) => calosc.includes(s));
};
