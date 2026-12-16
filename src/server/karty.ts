import "server-only";
import { sql } from "drizzle-orm";
import { strToU8, zipSync } from "fflate";
import { utils, write, type WorkSheet } from "xlsx";
import { db } from "@/db/client";
import { KOLEJNOSC_FORM } from "@/lib/format";
import type { RodzajZajec } from "@/lib/typy";

type Wiersz = {
  osoba: string;
  kierunek: string;
  stopien: string;
  kod: string;
  kurs: string;
  forma: RodzajZajec;
  godzinyGrupy: number;
  godziny: number;
};

export const doPliku = (arkusze: Record<string, WorkSheet>) => {
  const skoroszyt = utils.book_new();
  for (const [nazwa, arkusz] of Object.entries(arkusze)) utils.book_append_sheet(skoroszyt, arkusz, nazwa.slice(0, 31));
  return write(skoroszyt, { type: "buffer", bookType: "xlsx" }) as Buffer;
};

export const nazwaPliku = (tekst: string) =>
  tekst
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\w.-]+/g, "_");

export async function kartaXlsx(prowadzacyId: number, semestrId: number) {
  const wiersze = await db.execute<Wiersz & { semestr: string }>(sql`
    select concat_ws(' ', p.tytul, p.imie, p.nazwisko) as osoba, ki.skrot as kierunek, ps.stopien, k.kod,
      k.nazwa as kurs, f.rodzaj as forma, f.liczba_godzin as "godzinyGrupy", pz.liczba_godzin as godziny,
      vs.oznaczenie as semestr
    from prowadzacy p
    join v_semestr vs on vs.id = ${semestrId}
    join powierzenie_zajec pz on pz.prowadzacy_id = p.id
    join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
    join plan_powierzen pp on pp.id = z.plan_powierzen_id and pp.semestr_id = vs.id
    join forma_zajec f on f.id = z.forma_zajec_id
    join kurs k on k.id = f.kurs_id
    join instancja_planu i on i.id = pp.instancja_planu_id
    join plan_studiow ps on ps.id = i.plan_studiow_id
    join kierunek ki on ki.id = ps.kierunek_id
    where p.id = ${prowadzacyId}
    order by k.nazwa, f.rodzaj
  `);
  const [pierwszy] = wiersze;
  if (!pierwszy) return null;

  const grupy = wiersze.flatMap((w) => {
    const pelne = Math.floor(w.godziny / w.godzinyGrupy);
    const reszta = w.godziny % w.godzinyGrupy;
    return [...Array<number>(pelne).fill(w.godzinyGrupy), ...(reszta ? [reszta] : [])].map((godziny) => ({ ...w, godziny }));
  });
  const naglowek = ["Lp.", "Kierunek", "Stopień", "Kod kursu", "Nazwa kursu", ...KOLEJNOSC_FORM, "Uwagi"];
  const dane = grupy.map((g, i) => [
    i + 1,
    g.kierunek,
    g.stopien,
    g.kod,
    g.kurs,
    ...KOLEJNOSC_FORM.map((f) => (f === g.forma ? g.godziny : null)),
    g.godziny < g.godzinyGrupy ? `część grupy (${g.godziny} z ${g.godzinyGrupy} h)` : null,
  ]);
  const sumy = KOLEJNOSC_FORM.map((f) => grupy.filter((g) => g.forma === f).reduce((s, g) => s + g.godziny, 0));
  const arkusz = utils.aoa_to_sheet([
    ["Karta powierzeń zajęć dydaktycznych"],
    ["Prowadzący", null, pierwszy.osoba],
    ["Semestr", null, pierwszy.semestr],
    [],
    naglowek,
    ...dane,
    [null, null, null, null, "Razem w formach", ...sumy],
    [null, null, null, null, "Razem godzin", sumy.reduce((s, x) => s + x, 0)],
  ]);
  arkusz["!cols"] = [5, 10, 9, 22, 48, 6, 6, 6, 6, 6, 28].map((wch) => ({ wch }));
  return {
    nazwa: `karta_${nazwaPliku(pierwszy.osoba)}_${pierwszy.semestr.replace("/", "-")}.xlsx`,
    plik: doPliku({ Powierzenia: arkusz }),
  };
}

export async function kartyZip(osoby: number[], semestrId: number) {
  const pliki: Record<string, Uint8Array> = {};
  for (const id of osoby) {
    const karta = await kartaXlsx(id, semestrId);
    if (karta) pliki[pliki[karta.nazwa] ? karta.nazwa.replace(".xlsx", `_${id}.xlsx`) : karta.nazwa] = new Uint8Array(karta.plik);
  }
  if (!Object.keys(pliki).length) pliki["brak_powierzen.txt"] = strToU8("Wybrane osoby nie mają powierzeń w tym semestrze.");
  return zipSync(pliki);
}
