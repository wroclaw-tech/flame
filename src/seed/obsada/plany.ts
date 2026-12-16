import type { PlanPowierzen, Powierzenie, Zapotrzebowanie } from "../data/powierzenia";
import type { Kierunek, Kurs, PlanStudiow } from "../data/program";
import type { RodzajZajec } from "../data/typy";
import type { FormaArkusza, KursArkusza } from "./arkusz";
import { bezZnakow } from "./osoby";
import { kursySylabusa } from "./sylabus";

export const WYDZIAL = "W4N";
export const ROK = 2026;

export const kierunki: Kierunek[] = [
  { wydzial: WYDZIAL, skrot: "IST", nazwa: "Informatyka stosowana" },
  { wydzial: WYDZIAL, skrot: "IST-EN", nazwa: "Informatyka stosowana (w języku angielskim)" },
  { wydzial: WYDZIAL, skrot: "INS", nazwa: "Inżynieria systemów" },
  { wydzial: WYDZIAL, skrot: "SZI", nazwa: "Sztuczna inteligencja" },
];

const plan = (
  kierunek: string,
  stopien: "I" | "II",
  liczbaEtapow: number,
  obowiazujeOd = "2023/24",
): PlanStudiow => ({
  klucz: `${kierunek}-${stopien}`,
  kierunek,
  stopien,
  formaStudiow: "stacjonarne",
  obowiazujeOd,
  liczbaEtapow,
  kursyEtapow: {},
});

const PLAN_Z_SYLABUSA = "IST-I";

const definicjePlanow = () => [
  plan("IST", "I", 7, "2025/26"),
  plan("IST", "II", 3),
  plan("IST-EN", "I", 7),
  plan("IST-EN", "II", 4),
  plan("INS", "I", 7),
  plan("INS", "II", 3),
  plan("SZI", "II", 3),
];

const NAZWY_W_SYLABUSIE: Record<string, string> = {
  "Aplikacje webowe na platformie NET": "Aplikacje webowe na platformę .NET",
  "Hurtownie danych": "Modelowanie i analiza danych biznesowych",
  "Rachunek prawdopodobieństwa i statyst. matem.": "Rachunek prawdopodobieństwa i statystyka",
  "Sztuczna inteligencja i inżynieria wiedzy": "Sztuczna inteligencja",
  "Zespołowe przedsięwzięcie informatyczne": "Zespołowe przedsięwzięcie inżynierskie",
};

const MIN_GRUPA: Record<RodzajZajec, number> = { W: 30, C: 25, S: 15, L: 10, P: 10 };
const RZYMSKIE: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };

export const uprosc = (nazwa: string) =>
  bezZnakow(nazwa.replace(/\(L\)$/, "")).replace(/[^a-z0-9]/g, "");

const ALIASY = new Map(Object.entries(NAZWY_W_SYLABUSIE).map(([z, na]) => [uprosc(z), uprosc(na)]));
const kluczKursu = (nazwa: string) => ALIASY.get(uprosc(nazwa)) ?? uprosc(nazwa);

function ustalPlan({ kierunek, rok }: KursArkusza) {
  const k = bezZnakow(kierunek);
  const skrot = k.startsWith("inz") ? "INS" : k.startsWith("sztuczna") ? "SZI" : rok.includes("INFAN") ? "IST-EN" : "IST";
  return `${skrot}-${/IIM|mgr/.test(rok) ? "II" : "I"}`;
}

function ustalEtap({ nazwa, rok, oznaczenia }: KursArkusza) {
  const cyfra = rok.match(/(\d)\s*sem|s\.\s*(\d)/);
  if (cyfra) return Number(cyfra[1] ?? cyfra[2]);
  const rzymska = rok.match(/\b([IV]+)\s*sem/);
  if (rzymska) return RZYMSKIE[rzymska[1]!]!;
  const zUwag = oznaczenia.map((o) => o.match(/^s\.\s*(\d)/)?.[1]).find(Boolean);
  if (!zUwag) throw new Error(`Nie rozpoznano etapu kursu ${nazwa} (${rok}).`);
  return Number(zUwag);
}

function ustalNazwe({ nazwa, uwagi }: KursArkusza, nazwiska: string[]) {
  const pelna = /^Moduł wybieralny/.test(nazwa) && uwagi[0] ? uwagi[0] : nazwa;
  return nazwiska
    .reduce((n, nazwisko) => {
      const i = n.search(new RegExp(`\\s*-\\s*(\\p{L}+ )?${nazwisko.replace(/[^\p{L}-]/gu, ".")}(?!\\p{L})`, "u"));
      return i > 0 ? n.slice(0, i) : n;
    }, pelna)
    .replace(/\s*(niewybrane|-\s*anulowano)$/, "")
    .replace("_ ", ": ")
    .trim();
}

export function semestrRozpoczecia(semestr: "zimowy" | "letni", etap: number) {
  const numer = ROK * 2 + (semestr === "letni" ? 1 : 0) - (etap - 1);
  const poczatek = Math.floor(numer / 2);
  return {
    poczatek,
    klucz: `${poczatek}/${String(poczatek + 1).slice(2)}-${numer % 2 ? "L" : "Z"}`,
    nabor: numer % 2 ? `nabór letni ${poczatek + 1}` : `nabór ${poczatek}`,
  };
}

function zbudujPowierzenia(
  { godziny, liczbaGodzin: dawneGodziny, liczbaGrup }: FormaArkusza,
  noweGodziny: number,
  adresy: Map<number, string>,
) {
  const powierzenia: Powierzenie[] = [...godziny].map(([kolumna, h]) => ({
    prowadzacy: adresy.get(kolumna)!,
    liczbaGodzin: Math.max(1, Math.round((h * noweGodziny) / dawneGodziny)),
  }));
  const suma = powierzenia.reduce((s, p) => s + p.liczbaGodzin, 0);
  const nadmiar = suma - liczbaGrup * noweGodziny;
  if (nadmiar <= 0) return { powierzenia, grupy: liczbaGrup };
  const najwieksze = powierzenia.reduce((x, y) => (y.liczbaGodzin > x.liczbaGodzin ? y : x));
  if (nadmiar < noweGodziny / 2 && najwieksze.liczbaGodzin > nadmiar) {
    najwieksze.liczbaGodzin -= nadmiar;
    return { powierzenia, grupy: liczbaGrup };
  }
  return { powierzenia, grupy: Math.ceil(suma / noweGodziny) };
}

export function zbudujPlany(kursyArkusza: KursArkusza[], adresy: Map<number, string>, nazwiska: string[]) {
  const planyStudiow = definicjePlanow();
  const kursy = new Map<string, Kurs>();
  const grupyKursow = new Map<string, Set<string>>();
  const plany = new Map<string, PlanPowierzen & { planStudiow: string; start: string }>();
  const pominiete: string[] = [];

  const dodajKurs = (planStudiow: PlanStudiow, etap: number, kurs: Kurs, klucz: string) => {
    kursy.set(kurs.kod, kurs);
    (planStudiow.kursyEtapow[etap] ??= []).push(kurs.kod);
    grupyKursow.set(klucz, (grupyKursow.get(klucz) ?? new Set()).add(kurs.kod));
  };

  const planSylabusa = planyStudiow.find((p) => p.klucz === PLAN_Z_SYLABUSA)!;
  for (const { etap, ...kurs } of kursySylabusa) dodajKurs(planSylabusa, etap, kurs, kluczKursu(kurs.nazwa));

  for (const wpis of kursyArkusza) {
    if (!wpis.formy.length) continue;
    const kluczPlanuStudiow = ustalPlan(wpis);
    const planStudiow = planyStudiow.find((p) => p.klucz === kluczPlanuStudiow)!;
    const etap = ustalEtap(wpis);
    const nazwa = ustalNazwe(wpis, nazwiska);
    const klucz = kluczKursu(nazwa);

    let docelowe: Kurs[];
    if (planStudiow === planSylabusa) {
      docelowe = kursySylabusa.filter((k) => k.etap === etap && kluczKursu(k.nazwa) === klucz);
      if (!docelowe.length) {
        pominiete.push(nazwa);
        continue;
      }
    } else {
      const powtorzona = (planStudiow.kursyEtapow[etap] ?? []).some((kod) => kursy.get(kod)!.nazwa === nazwa);
      const specjalnosc = wpis.oznaczenia.find((o) => /^(IO|PSI|ZSTI)$/.test(o));
      const numer = (planStudiow.kursyEtapow[etap]?.length ?? 0) + 1;
      const kurs: Kurs = {
        kod: `${kluczPlanuStudiow}-S${etap}-${String(numer).padStart(2, "0")}`,
        nazwa: powtorzona && specjalnosc ? `${nazwa} (${specjalnosc})` : nazwa,
        punktyEcts: 0,
        formy: Object.fromEntries(wpis.formy.map((f) => [f.rodzaj, f.liczbaGodzin])),
      };
      const polskaNazwa = wpis.uwagi.map(kluczKursu).find((k) => grupyKursow.has(k));
      dodajKurs(planStudiow, etap, kurs, grupyKursow.has(klucz) ? klucz : (polskaNazwa ?? klucz));
      docelowe = [kurs];
    }

    const start = semestrRozpoczecia(wpis.semestr, etap);
    const instancja = `${kluczPlanuStudiow} ${start.nabor}`;
    const semestr = `${ROK}/${String(ROK + 1).slice(2)}-${wpis.semestr === "letni" ? "L" : "Z"}`;
    const kluczPlanuPowierzen = `${instancja} ${semestr}`;
    if (!plany.has(kluczPlanuPowierzen)) {
      plany.set(kluczPlanuPowierzen, {
        planStudiow: kluczPlanuStudiow,
        start: start.klucz,
        instancja,
        semestr,
        dataModyfikacji: wpis.semestr === "letni" ? "2026-11-27T12:00:00+01:00" : "2026-09-28T12:00:00+02:00",
        zapotrzebowania: [],
      });
    }

    const studenci =
      wpis.liczbaStudentow ?? Math.max(...wpis.formy.map((f) => f.liczbaGrup * MIN_GRUPA[f.rodzaj]));
    for (const kurs of docelowe) {
      for (const [rodzaj, godziny] of Object.entries(kurs.formy) as [RodzajZajec, number][]) {
        const forma = wpis.formy.find((f) => f.rodzaj === rodzaj);
        const obsada = forma && zbudujPowierzenia(forma, godziny, adresy);
        const zapotrzebowanie: Zapotrzebowanie = {
          kurs: kurs.kod,
          forma: rodzaj,
          liczbaStudentow: studenci,
          rzeczywistaLiczbaGrup: obsada?.grupy,
          powierzenia: obsada?.powierzenia ?? [],
        };
        plany.get(kluczPlanuPowierzen)!.zapotrzebowania.push(zapotrzebowanie);
      }
    }
  }

  const wszystkie = [...plany.values()];
  const instancje = new Map(
    wszystkie.map((p) => [
      p.instancja,
      { oznaczenie: p.instancja, planStudiow: p.planStudiow, semestrRozpoczecia: p.start },
    ]),
  );
  return {
    planyStudiow,
    kursy: [...kursy.values()],
    grupyKursow: [...grupyKursow.values()],
    instancjePlanu: [...instancje.values()],
    planyPowierzen: wszystkie.map(({ planStudiow: _, start: __, ...p }): PlanPowierzen => p),
    pominiete,
  };
}

export const godzinyZapotrzebowania = (z: Zapotrzebowanie, kursy: Map<string, Kurs>) => {
  const grupy = z.rzeczywistaLiczbaGrup ?? Math.max(1, Math.floor(z.liczbaStudentow / MIN_GRUPA[z.forma]));
  return grupy * kursy.get(z.kurs)!.formy[z.forma]!;
};
