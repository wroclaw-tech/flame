import { sql } from "drizzle-orm";
import { db } from "../db/client";
import { tokeny } from "./data/propozycje";

const kandydaci = sql`
  select
    concat_ws(' ', p.tytul, p.imie, p.nazwisko) as prowadzacy,
    k.kod, f.rodzaj, z.godziny_nieobsadzone as wolne, vs.oznaczenie as semestr,
    r.godziny_powierzone + z.godziny_nieobsadzone as po, r.limit_godzin,
    r.pensum_bazowe * g.prog_zgody_pisemnej / 100 as prog
  from v_zapotrzebowanie z
  join v_plan_powierzen pp on pp.id = z.plan_powierzen_id and pp.status = 'wPrzygotowaniu'
  join v_semestr vs on vs.id = pp.semestr_id
  join forma_zajec f on f.id = z.forma_zajec_id
  join kurs k on k.id = f.kurs_id
  join kompetencja c on c.kurs_id = k.id
  join prowadzacy p on p.id = c.prowadzacy_id
  join v_roczne_rozliczenie_pensum r on r.nauczyciel_akademicki_id = p.id
  join roczne_rozliczenie_pensum rr on rr.id = r.id
  join norma_pensum n on n.id = rr.norma_pensum_id
  join grupa_pracownicza g on g.id = n.grupa_pracownicza_id
  where z.godziny_nieobsadzone > 0
`;

export async function wypiszScenariusze() {
  const przyklad = async (warunek: ReturnType<typeof sql>) => {
    const [w] = await db.execute<Record<string, string>>(
      sql`select * from (${kandydaci}) t where ${warunek} order by semestr, kod, prowadzacy limit 1`,
    );
    return w ? `${w.prowadzacy}, ${w.kod} ${w.rodzaj}, ${w.wolne} h (${w.semestr}); limit ${w.limit_godzin} h` : "brak";
  };
  const [plany] = await db.execute<Record<string, string>>(sql`
    select
      count(distinct p.id) filter (where p.status = 'zatwierdzony') as zatwierdzone,
      count(distinct p.id) as wszystkie,
      count(distinct v.id) filter (where v.po_zatwierdzeniu) as po_zatwierdzeniu
    from v_plan_powierzen p
    join v_semestr s on s.id = p.semestr_id and s.oznaczenie = '2026/27-L'
    join zapotrzebowanie z on z.plan_powierzen_id = p.id
    left join v_powierzenie_zajec v on v.zapotrzebowanie_id = z.id
  `);
  console.table({
    "UC06 bez przekroczenia progu": await przyklad(sql`po <= prog`),
    "UC06 wymagana zgoda (K4)": await przyklad(sql`po > prog and po <= limit_godzin`),
    "UC06 blokada limitu (K3)": await przyklad(sql`po > limit_godzin`),
    "UC12 otwarta propozycja": tokeny.otwarta,
    "UC12 otwarta, wymaga zgody (K2)": tokeny.otwartaZeZgoda,
    "UC12 nowsza wersja (K1)": tokeny.zastapiona,
    "UC12 po terminie (K1)": tokeny.poTerminie,
    "UC17 plany 2026/27-L":
      `${plany!.zatwierdzone} z ${plany!.wszystkie} zatwierdzone, zmiany po zatwierdzeniu: ${plany!.po_zatwierdzeniu}`,
  });
}
