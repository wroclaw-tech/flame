import "server-only";
import { sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import type {
  FormaStudiow,
  PodstawaZnizki,
  Preferencja,
  RodzajInnychGodzin,
  RodzajSemestru,
  RodzajZajec,
  Rola,
  Stanowisko,
  StatusZgloszenia,
  StopienStudiow,
} from "@/lib/typy";

export type FormaKursu = { rodzaj: RodzajZajec; liczbaGodzin: number };
export type Kurs = { id: number; kod: string; nazwa: string; formy: FormaKursu[] };
export type Norma = { id: number; grupa: string; stanowisko: Stanowisko; pensum: number; limit: number; limitZeZgoda: number | null; prog: number };

export async function pobierzNormy(): Promise<Norma[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return [
    ...(await db.execute<Norma>(sql`
      select n.id, g.nazwa as grupa, n.stanowisko, n.pensum_bazowe as pensum, n.limit_maksymalny as limit,
        n.limit_ze_zgoda_prorektora as "limitZeZgoda", g.prog_zgody_pisemnej as prog
      from norma_pensum n join grupa_pracownicza g on g.id = n.grupa_pracownicza_id order by g.id, n.stanowisko
    `)),
  ];
}

const FORMY_KURSU = sql`coalesce((select json_agg(json_build_object('rodzaj', f.rodzaj, 'liczbaGodzin', f.liczba_godzin) order by f.rodzaj)
  from forma_zajec f where f.kurs_id = k.id), '[]'::json)`;

export async function pobierzKursy(wydzialId: number | null): Promise<Kurs[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return [
    ...(await db.execute<Kurs>(sql`
      select k.id, k.kod, k.nazwa, ${FORMY_KURSU} as formy from kurs k
      ${
        wydzialId
          ? sql`where exists (select 1 from etap_kurs ek join etap e on e.id = ek.etap_id join plan_studiow ps on ps.id = e.plan_studiow_id
              join kierunek ki on ki.id = ps.kierunek_id where ek.kurs_id = k.id and ki.wydzial_id = ${wydzialId})`
          : sql``
      }
      order by k.nazwa collate "pl-PL-x-icu", k.kod
    `)),
  ];
}

export type DaneOsoby = {
  id: number;
  wydzialId: number;
  tytul: string | null;
  imie: string;
  nazwisko: string;
  email: string;
  katedra: string | null;
  rodzaj: "nauczyciel" | "ekspert";
  numer: string | null;
  konto: string | null;
  kompetencje: number[];
};
export type RozliczenieOsoby = {
  normaPensumId: number;
  wymiarEtatu: number;
  zgodaProrektora: boolean;
  znizki: { podstawa: PodstawaZnizki; opis: string; liczbaGodzin: number }[];
  inne: { semestr: RodzajSemestru; rodzaj: RodzajInnychGodzin; opis: string; liczbaGodzin: number }[];
};

export async function pobierzOsobe(id: number, rokId: number) {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const [[osoba], [rozliczenie]] = await Promise.all([
    db.execute<DaneOsoby>(sql`
      select p.id, p.wydzial_id as "wydzialId", p.tytul, p.imie, p.nazwisko, p.adres_email as email, p.katedra,
        case when n.prowadzacy_id is null then 'ekspert' else 'nauczyciel' end as rodzaj,
        coalesce(n.numer_pracownika, e.numer_umowy) as numer,
        (select login from konto_uzytkownika where prowadzacy_id = p.id) as konto,
        coalesce((select json_agg(kurs_id) from kompetencja where prowadzacy_id = p.id), '[]'::json) as kompetencje
      from prowadzacy p
      left join nauczyciel_akademicki n on n.prowadzacy_id = p.id
      left join ekspert_zewnetrzny e on e.prowadzacy_id = p.id
      where p.id = ${id}
    `),
    db.execute<RozliczenieOsoby>(sql`
      select r.norma_pensum_id as "normaPensumId", r.wymiar_etatu::float8 as "wymiarEtatu", r.zgoda_prorektora as "zgodaProrektora",
        coalesce((select json_agg(json_build_object('podstawa', podstawa, 'opis', coalesce(opis, ''), 'liczbaGodzin', liczba_godzin) order by id)
          from znizka_pensum where roczne_rozliczenie_pensum_id = r.id), '[]'::json) as znizki,
        coalesce((select json_agg(json_build_object('semestr', semestr, 'rodzaj', rodzaj, 'opis', coalesce(opis, ''), 'liczbaGodzin', liczba_godzin) order by semestr, id)
          from inne_godziny where roczne_rozliczenie_pensum_id = r.id), '[]'::json) as inne
      from roczne_rozliczenie_pensum r where r.nauczyciel_akademicki_id = ${id} and r.rok_akademicki_id = ${rokId}
    `),
  ]);
  return osoba ? { osoba, rozliczenie: rozliczenie ?? null } : null;
}

export async function pobierzPreferencje(prowadzacyId: number, semestrId: number): Promise<Preferencja[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return [
    ...(await db.execute<Preferencja>(sql`
      select prowadzacy_id as "prowadzacyId", kurs_id as "kursId", preferowana_forma as forma, opis_dostepnosci as opis
      from preferencja_prowadzacego where prowadzacy_id = ${prowadzacyId} and semestr_id = ${semestrId} order by id
    `)),
  ];
}

export type PlanStudiow = { id: number; stopien: StopienStudiow; formaStudiow: FormaStudiow; obowiazujeOd: string; semestry: number; kursy: number; nabory: number };
export type Kierunek = { id: number; nazwa: string; skrot: string; plany: PlanStudiow[] };

export async function pobierzKierunki(wydzialId: number): Promise<Kierunek[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return [
    ...(await db.execute<Kierunek>(sql`
      select k.id, k.nazwa, k.skrot, coalesce((
        select json_agg(json_build_object('id', ps.id, 'stopien', ps.stopien, 'formaStudiow', ps.forma_studiow, 'obowiazujeOd', ps.obowiazuje_od,
          'semestry', (select count(*) from etap where plan_studiow_id = ps.id),
          'kursy', (select count(*) from etap_kurs ek join etap e on e.id = ek.etap_id where e.plan_studiow_id = ps.id),
          'nabory', (select count(*) from instancja_planu where plan_studiow_id = ps.id)) order by ps.stopien, ps.forma_studiow desc, ps.obowiazuje_od desc)
        from plan_studiow ps where ps.kierunek_id = k.id), '[]'::json) as plany
      from kierunek k where k.wydzial_id = ${wydzialId} order by k.nazwa collate "pl-PL-x-icu"
    `)),
  ];
}

export type KursPlanu = Kurs & { etap: number; ects: number; ogolny: boolean };

export async function pobierzProgram(planId: number, wydzialId: number) {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const [[plan], kursy] = await Promise.all([
    db.execute<{ id: number; kierunek: string; skrot: string; stopien: StopienStudiow; formaStudiow: FormaStudiow; obowiazujeOd: string; etapy: number[]; nabory: string[] }>(sql`
      select ps.id, k.nazwa as kierunek, k.skrot, ps.stopien, ps.forma_studiow as "formaStudiow", ps.obowiazuje_od as "obowiazujeOd",
        array(select numer from etap where plan_studiow_id = ps.id order by numer) as etapy,
        array(select oznaczenie from instancja_planu where plan_studiow_id = ps.id order by oznaczenie) as nabory
      from plan_studiow ps join kierunek k on k.id = ps.kierunek_id where ps.id = ${planId} and k.wydzial_id = ${wydzialId}
    `),
    db.execute<KursPlanu>(sql`
      select k.id, k.kod, k.nazwa, k.punkty_ects as ects, k.ogolny, e.numer as etap, ${FORMY_KURSU} as formy
      from etap e join etap_kurs ek on ek.etap_id = e.id join kurs k on k.id = ek.kurs_id
      where e.plan_studiow_id = ${planId} order by e.numer, k.nazwa collate "pl-PL-x-icu"
    `),
  ]);
  return plan ? { ...plan, kursy: [...kursy] } : null;
}

export type Zgloszenie = {
  id: number;
  zapotrzebowanieId: number;
  semestrId: number;
  semestr: string;
  wydzial: string;
  plan: string;
  kurs: string;
  forma: RodzajZajec;
  grupy: number;
  studenci: number;
  liczbaGrup: number;
  uzasadnienie: string;
  status: StatusZgloszenia;
  odpowiedz: string | null;
  data: string;
};

const ZRODLO_POZYCJI = sql`
  join forma_zajec f on f.id = z.forma_zajec_id
  join kurs k on k.id = f.kurs_id
  join plan_powierzen pp on pp.id = z.plan_powierzen_id
  join v_semestr vs on vs.id = pp.semestr_id
  join semestr s on s.id = pp.semestr_id
  join instancja_planu i on i.id = pp.instancja_planu_id
  join plan_studiow ps on ps.id = i.plan_studiow_id
  join kierunek ki on ki.id = ps.kierunek_id
  join wydzial w on w.id = ki.wydzial_id
`;

export async function pobierzZgloszenia(wydzialId: number | null): Promise<Zgloszenie[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return [
    ...(await db.execute<Zgloszenie>(sql`
      select g.id, g.zapotrzebowanie_id as "zapotrzebowanieId", s.id as "semestrId", vs.oznaczenie as semestr, w.skrot as wydzial,
        i.oznaczenie as plan, k.nazwa as kurs, f.rodzaj as forma, z.liczba_grup as grupy, z.liczba_studentow as studenci,
        g.liczba_grup as "liczbaGrup", g.uzasadnienie, g.status, g.odpowiedz,
        to_char(g.data_zgloszenia at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as data
      from zgloszenie_dorobienia_grupy g
      join v_zapotrzebowanie z on z.id = g.zapotrzebowanie_id
      ${ZRODLO_POZYCJI}
      ${wydzialId ? sql`where ki.wydzial_id = ${wydzialId}` : sql``}
      order by g.data_zgloszenia desc
    `)),
  ];
}

export type PozycjaDoZgloszenia = { id: number; kurs: string; kod: string; forma: RodzajZajec; plan: string; wydzial: string; grupy: number; studenci: number };

export async function pobierzPozycjeSemestru(semestrId: number): Promise<PozycjaDoZgloszenia[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return [
    ...(await db.execute<PozycjaDoZgloszenia>(sql`
      select z.id, k.nazwa as kurs, k.kod, f.rodzaj as forma, i.oznaczenie as plan, w.skrot as wydzial, z.liczba_grup as grupy, z.liczba_studentow as studenci
      from v_zapotrzebowanie z ${ZRODLO_POZYCJI}
      where pp.semestr_id = ${semestrId} order by k.nazwa collate "pl-PL-x-icu", f.rodzaj, i.oznaczenie
    `)),
  ];
}

export type MojePowierzenie = { id: number; semestrId: number; kod: string; kurs: string; forma: RodzajZajec; godziny: number; plan: string; zatwierdzono: string | null };

export async function pobierzMojePowierzenia(prowadzacyId: number, rokId: number): Promise<MojePowierzenie[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return [
    ...(await db.execute<MojePowierzenie>(sql`
      select pz.id, pp.semestr_id as "semestrId", k.kod, k.nazwa as kurs, f.rodzaj as forma, pz.liczba_godzin as godziny,
        i.oznaczenie as plan, pp.data_zatwierdzenia::text as zatwierdzono
      from powierzenie_zajec pz join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id ${ZRODLO_POZYCJI}
      where pz.prowadzacy_id = ${prowadzacyId} and s.rok_akademicki_id = ${rokId}
      order by k.nazwa collate "pl-PL-x-icu", f.rodzaj
    `)),
  ];
}

export type KontoWiersz = { id: number; login: string; email: string | null; role: Rola[]; aktywne: boolean; wydzialId: number | null; prowadzacyId: number | null; osoba: string | null; wydzial: string | null };

export async function pobierzKonta() {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const [konta, wydzialy, osoby] = await Promise.all([
    db.execute<KontoWiersz>(sql`
      select ku.id, ku.login, ku.adres_email as email, ku.role::text[] as role, ku.aktywne, ku.wydzial_id as "wydzialId",
        ku.prowadzacy_id as "prowadzacyId", concat_ws(' ', p.tytul, p.imie, p.nazwisko) as osoba, w.skrot as wydzial
      from konto_uzytkownika ku left join prowadzacy p on p.id = ku.prowadzacy_id left join wydzial w on w.id = ku.wydzial_id order by ku.login
    `),
    db.execute<{ id: number; nazwa: string; skrot: string }>(sql`select id, nazwa, skrot from wydzial order by skrot`),
    db.execute<{ id: number; nazwa: string; email: string; wydzialId: number }>(sql`
      select id, concat_ws(' ', nazwisko, imie) as nazwa, adres_email as email, wydzial_id as "wydzialId"
      from prowadzacy order by nazwisko collate "pl-PL-x-icu", imie
    `),
  ]);
  return { konta: [...konta], wydzialy: [...wydzialy], osoby: [...osoby] };
}
