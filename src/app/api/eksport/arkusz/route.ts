import type { NextRequest } from "next/server";
import { utils, type CellObject, type WorkSheet } from "xlsx";
import { dzisiaj, nazwaPlanu, nazwiskoImie } from "@/lib/format";
import { godzinyPozycji } from "@/lib/pensum";
import { doPliku } from "@/server/karty";
import { pobierzSemestry } from "@/server/kalendarz";
import { wczytajObsade } from "@/server/obsada";
import { blad, plik, XLSX, zUprawnieniem } from "@/server/pliki";

export async function GET(zadanie: NextRequest) {
  const konto = await zUprawnieniem(["osobaDokonujacaPowierzen"]);
  if (konto instanceof Response) return konto;
  if (!konto.wydzialId) return blad("Konto nie ma wydziału.", 403);
  const { semestry } = await pobierzSemestry();
  const semestr = semestry.find((s) => s.id === Number(zadanie.nextUrl.searchParams.get("semestr")));
  if (!semestr) return blad("Wybierz semestr.");
  const obsada = await wczytajObsade(konto.wydzialId, semestr.rokId);
  const plany = new Map(obsada.plany.map((p) => [p.id, p]));
  const osoby = obsada.osoby;

  const STALE = 10;
  const PIERWSZY = 12;
  const pozycje = [...obsada.pozycje].sort((a, b) => plany.get(a.planId)!.semestrId - plany.get(b.planId)!.semestrId || a.planId - b.planId);
  const ostatni = PIERWSZY + pozycje.length - 1;
  const arkusz: WorkSheet = {};
  const wpisz = (r: number, c: number, wartosc: string | number | null | undefined, formula?: string) => {
    if ((wartosc === null || wartosc === undefined || wartosc === "") && !formula) return;
    const komorka: CellObject = { t: typeof wartosc === "number" || formula ? "n" : "s", v: wartosc ?? 0 };
    if (formula) komorka.f = formula;
    arkusz[utils.encode_cell({ r: r - 1, c })] = komorka;
  };

  ["Prowadzący", "Tytuł", "Katedra", "Pensum", "Próg zgody", "Limit", "Godziny inne i z innych wydziałów", "ZIMA", "LATO", "RAZEM"].forEach(
    (e, i) => wpisz(i + 1, STALE - 1, e),
  );
  ["Semestr", "Plan", "Kod", "Kurs", "Forma", "Studenci", "Grupy", "Godziny", "Obsadzone", "Brak"].forEach((e, i) => wpisz(11, i, e));

  const zakresy = { zimowy: [] as string[], letni: [] as string[] };
  pozycje.forEach((p, i) => {
    const r = PIERWSZY + i;
    const plan = plany.get(p.planId)!;
    const s = obsada.semestry.find((x) => x.id === plan.semestrId)!;
    zakresy[s.rodzaj].push(String(r));
    [s.oznaczenie, nazwaPlanu(plan), p.kod, p.kurs, p.forma, p.studenci, p.grupy].forEach((w, c) => wpisz(r, c, w));
    const pierwsza = utils.encode_col(STALE);
    const ostatnia = utils.encode_col(STALE + osoby.length - 1);
    wpisz(r, 7, godzinyPozycji(p), `G${r}*${p.godzinyGrupy}`);
    const suma = p.powierzenia.reduce((x, y) => x + y.godziny, 0);
    wpisz(r, 8, suma, `SUM(${pierwsza}${r}:${ostatnia}${r})`);
    wpisz(r, 9, godzinyPozycji(p) - suma, `H${r}-I${r}`);
  });

  osoby.forEach((o, i) => {
    const c = STALE + i;
    const kol = utils.encode_col(c);
    const r = o.rozliczenie;
    const inne = {
      zimowy: o.pozaWydzialem.zimowy + (r?.inne.zimowy ?? 0),
      letni: o.pozaWydzialem.letni + (r?.inne.letni ?? 0),
    };
    [nazwiskoImie(o), o.tytul, o.katedra, r?.pensum, r?.progGodzin, r?.limit, inne.zimowy + inne.letni || null].forEach((w, w0) =>
      wpisz(w0 + 1, c, w),
    );
    const wiersze = { zimowy: 0, letni: 0 };
    pozycje.forEach((p, j) => {
      const g = p.powierzenia.filter((x) => x.prowadzacyId === o.id).reduce((s, x) => s + x.godziny, 0);
      if (!g) return;
      wpisz(PIERWSZY + j, c, g);
      wiersze[obsada.semestry.find((s) => s.id === plany.get(p.planId)!.semestrId)!.rodzaj] += g;
    });
    const formula = (rodzaj: "zimowy" | "letni") => {
      const w = zakresy[rodzaj];
      return w.length ? `${inne[rodzaj]}+SUM(${kol}${w[0]}:${kol}${w.at(-1)})` : String(inne[rodzaj]);
    };
    wpisz(8, c, inne.zimowy + wiersze.zimowy, formula("zimowy"));
    wpisz(9, c, inne.letni + wiersze.letni, formula("letni"));
    wpisz(10, c, inne.zimowy + inne.letni + wiersze.zimowy + wiersze.letni, `${kol}8+${kol}9`);
  });

  arkusz["!ref"] = utils.encode_range({ r: 0, c: 0 }, { r: Math.max(ostatni, 11) - 1, c: STALE + osoby.length - 1 });
  arkusz["!cols"] = [11, 34, 22, 44, 7, 9, 7, 9, 10, 34, ...osoby.map(() => 12)].map((wch) => ({ wch }));
  arkusz["!autofilter"] = { ref: `A11:J${Math.max(ostatni, 11)}` };

  const pensum = utils.json_to_sheet(
    osoby.map((o) => ({
      Prowadzący: nazwiskoImie(o),
      Tytuł: o.tytul ?? "",
      "E-mail": o.email,
      Katedra: o.katedra ?? "",
      Stanowisko: o.rozliczenie?.stanowisko ?? "",
      Etat: o.rozliczenie?.etat ?? "",
      "Pensum bazowe": o.rozliczenie?.pensumBazowe ?? "",
      Zniżki: o.rozliczenie?.znizki ?? "",
      Pensum: o.rozliczenie?.pensum ?? "",
      Limit: o.rozliczenie?.limit ?? "",
    })),
  );
  return plik(
    new Uint8Array(doPliku({ Obsada: arkusz, Prowadzący: pensum })),
    `obsada_${semestr.rok.replace("/", "-")}_${dzisiaj()}.xlsx`,
    XLSX,
  );
}
