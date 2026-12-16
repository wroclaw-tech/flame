import type { PozycjaPropozycji, RodzajOdpowiedzi } from "./typy";

export type Analiza = { rodzaj: RodzajOdpowiedzi; pewnosc: number; wymagaWeryfikacji: boolean; pozycje: number[] };

const WZORCE: Record<RodzajOdpowiedzi, RegExp[]> = {
  odmowa: [/nie (mogę|jestem w stanie|podejmę|przyjm|zgadzam|poprowadz|będę)/, /rezygnuj/, /odmawiam/, /brak zgody/],
  prosbaOZmiane: [/zmian|zamian|zamien/, /zmniejsz|ogranicz|mniej/, /zwiększ|więcej|dodatkow/, /zamiast/, /prosz[ęe] o/, /wol(ę|ał)/],
  zgoda: [/akceptuj/, /zgadzam się/, /wyrażam zgodę/, /\bok\b|w porządku|pasuje/, /potwierdzam/],
};

const trafienia = (tekst: string, rodzaj: RodzajOdpowiedzi) => WZORCE[rodzaj].filter((w) => w.test(tekst)).length;

const FORMY: Record<string, RegExp> = {
  W: /wykład/,
  C: /ćwicze/,
  L: /laborator|\blab/,
  P: /projekt/,
  S: /seminari/,
};

export function analizujOdpowiedz(tresc: string, pozycje: PozycjaPropozycji[]): Analiza {
  const tekst = tresc.toLowerCase();
  const odmowa = trafienia(tekst, "odmowa");
  const zmiana = trafienia(tekst, "prosbaOZmiane");
  const zgoda = odmowa ? 0 : trafienia(tekst, "zgoda");
  const suma = odmowa + zmiana + zgoda;

  const rodzaj: RodzajOdpowiedzi = !suma ? "prosbaOZmiane" : zmiana ? "prosbaOZmiane" : odmowa ? "odmowa" : "zgoda";
  const pewnosc = !suma ? 0.3 : Math.min(0.95, 0.55 + 0.4 * (Math.max(odmowa, zmiana, zgoda) / suma) * Math.min(1, suma / 2));

  const ocena = pozycje.map((p) => {
    const slowa = p.kurs.toLowerCase().split(/[^\p{L}]+/u).filter((s) => s.length > 4);
    const pasujace = slowa.filter((s) => tekst.includes(s.slice(0, -2))).length;
    const akronim = p.kurs.split(/\s+/).map((s) => s[0]).join("").toLowerCase().replace(/[^\p{L}]/gu, "");
    const kurs =
      tekst.includes(p.kod.toLowerCase()) ||
      (slowa.length > 0 && pasujace / slowa.length >= 0.5) ||
      (akronim.length > 2 && new RegExp(`(^|[^\\p{L}])${akronim}([^\\p{L}]|$)`, "u").test(tekst));
    return { id: p.id, kurs, forma: FORMY[p.forma]!.test(tekst) };
  });
  const obie = ocena.filter((o) => o.kurs && o.forma);
  const trafione = obie.length ? obie : ocena.some((o) => o.kurs) ? ocena.filter((o) => o.kurs) : ocena.filter((o) => o.forma);
  return {
    rodzaj,
    pewnosc: Math.round(pewnosc * 100) / 100,
    wymagaWeryfikacji: pewnosc < 0.8 || (rodzaj !== "zgoda" && !trafione.length),
    pozycje: trafione.map((o) => o.id),
  };
}
