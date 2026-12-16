import "server-only";
import { sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import type { FormaStudiow, Konto, RodzajZajec, StopienStudiow } from "@/lib/typy";

export type WierszPowierzenia = {
  planId: number;
  kierunek: string;
  stopien: StopienStudiow;
  formaStudiow: FormaStudiow;
  instancja: string;
  semestr: string;
  etap: number;
  kod: string;
  kurs: string;
  forma: RodzajZajec;
  godziny: number;
  tytul: string | null;
  imie: string;
  nazwisko: string;
  email: string;
  poZatwierdzeniu: boolean;
  zmieniono: string;
};

export type ZatwierdzonyPlan = {
  id: number;
  wydzial: string;
  kierunek: string;
  stopien: StopienStudiow;
  formaStudiow: FormaStudiow;
  instancja: string;
  etap: number;
  zatwierdzono: string | null;
  przekazano: string | null;
  przyczyna: string | null;
  powierzenia: number;
  godziny: number;
  poZatwierdzeniu: number;
};

const ETAP = sql`(2 * (extract(year from r.data_rozpoczecia) - extract(year from rr.data_rozpoczecia))
  + (s.rodzaj = 'letni')::int - (sr.rodzaj = 'letni')::int + 1)::int`;

const ZRODLO = sql`
  from plan_powierzen pp
  join semestr s on s.id = pp.semestr_id
  join v_semestr vs on vs.id = s.id
  join rok_akademicki r on r.id = s.rok_akademicki_id
  join instancja_planu i on i.id = pp.instancja_planu_id
  join semestr sr on sr.id = i.semestr_rozpoczecia_id
  join rok_akademicki rr on rr.id = sr.rok_akademicki_id
  join plan_studiow ps on ps.id = i.plan_studiow_id
  join kierunek k on k.id = ps.kierunek_id
  join wydzial w on w.id = k.wydzial_id
`;

export async function pobierzPlanySemestru(semestrId: number): Promise<ZatwierdzonyPlan[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const plany = await db.execute<ZatwierdzonyPlan>(sql`
    select pp.id, w.skrot as wydzial, k.nazwa as kierunek, ps.stopien, ps.forma_studiow as "formaStudiow",
      i.oznaczenie as instancja, ${ETAP} as etap, pp.data_zatwierdzenia::text as zatwierdzono,
      pp.data_przekazania::text as przekazano, pp.przyczyna_opoznienia as przyczyna,
      p.powierzenia, p.godziny, p."poZatwierdzeniu"
    ${ZRODLO}
    cross join lateral (
      select count(v.id)::int as powierzenia, coalesce(sum(v.liczba_godzin), 0)::int as godziny,
        (count(*) filter (where v.po_zatwierdzeniu))::int as "poZatwierdzeniu"
      from zapotrzebowanie z left join v_powierzenie_zajec v on v.zapotrzebowanie_id = z.id
      where z.plan_powierzen_id = pp.id
    ) p
    where pp.semestr_id = ${semestrId}
    order by w.skrot, k.nazwa, ps.stopien, etap
  `);
  return [...plany];
}

export const widocznePlany = (plany: ZatwierdzonyPlan[], konto: Konto) =>
  konto.role.includes("pracownikDzialuKsztalcenia") ? plany : plany.filter((p) => p.wydzial === konto.wydzial);

export async function pobierzPowierzenia(semestrId: number): Promise<WierszPowierzenia[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return wczytajPowierzenia(semestrId);
}

export async function wczytajPowierzenia(semestrId: number) {
  const wiersze = await db.execute<WierszPowierzenia>(sql`
    select pp.id as "planId", k.nazwa as kierunek, ps.stopien, ps.forma_studiow as "formaStudiow",
      i.oznaczenie as instancja, vs.oznaczenie as semestr, ${ETAP} as etap, ku.kod, ku.nazwa as kurs,
      f.rodzaj as forma, v.liczba_godzin as godziny, p.tytul, p.imie, p.nazwisko, p.adres_email as email,
      v.po_zatwierdzeniu as "poZatwierdzeniu",
      (v.data_modyfikacji at time zone 'Europe/Warsaw')::date::text as zmieniono
    ${ZRODLO}
    join zapotrzebowanie z on z.plan_powierzen_id = pp.id
    join v_powierzenie_zajec v on v.zapotrzebowanie_id = z.id
    join forma_zajec f on f.id = z.forma_zajec_id
    join kurs ku on ku.id = f.kurs_id
    join prowadzacy p on p.id = v.prowadzacy_id
    where pp.semestr_id = ${semestrId} and pp.data_zatwierdzenia is not null
    order by k.nazwa, ps.stopien, etap, i.oznaczenie, ku.nazwa, f.rodzaj, p.nazwisko collate "pl-PL-x-icu"
  `);
  return [...wiersze];
}
