import { boolean, date, integer, pgView, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { rodzajSemestru, statusPropozycji } from "./enums";

export const vSemestr = pgView("v_semestr", {
  id: integer().notNull(),
  rokAkademickiId: integer().notNull(),
  rodzaj: rodzajSemestru().notNull(),
  oznaczenie: text().notNull(),
}).as(sql`
  select
    s.id,
    s.rok_akademicki_id,
    s.rodzaj,
    r.oznaczenie || case s.rodzaj when 'zimowy' then '-Z' else '-L' end as oznaczenie
  from semestr s
  join rok_akademicki r on r.id = s.rok_akademicki_id
`);

export const vZapotrzebowanie = pgView("v_zapotrzebowanie", {
  id: integer().notNull(),
  planPowierzenId: integer().notNull(),
  formaZajecId: integer().notNull(),
  liczbaStudentow: integer().notNull(),
  rzeczywistaLiczbaGrup: integer(),
  liczbaGrup: integer().notNull(),
  liczbaGodzin: integer().notNull(),
  godzinyNieobsadzone: integer().notNull(),
}).as(sql`
  select
    z.id,
    z.plan_powierzen_id,
    z.forma_zajec_id,
    z.liczba_studentow,
    z.rzeczywista_liczba_grup,
    g.liczba_grup,
    g.liczba_grup * f.liczba_godzin as liczba_godzin,
    g.liczba_grup * f.liczba_godzin - p.obsadzone as godziny_nieobsadzone
  from zapotrzebowanie z
  join forma_zajec f on f.id = z.forma_zajec_id
  join kurs k on k.id = f.kurs_id
  cross join lateral (
    select coalesce(z.rzeczywista_liczba_grup, greatest(1, z.liczba_studentow / case f.rodzaj
      when 'W' then case when k.ogolny then 70 else 30 end
      when 'C' then 25
      when 'S' then 15
      else 10
    end)) as liczba_grup
  ) g
  cross join lateral (
    select coalesce(sum(pz.liczba_godzin), 0)::integer as obsadzone
    from powierzenie_zajec pz
    where pz.zapotrzebowanie_id = z.id
  ) p
`);

export const vPlanPowierzen = pgView("v_plan_powierzen", {
  id: integer().notNull(),
  instancjaPlanuId: integer().notNull(),
  semestrId: integer().notNull(),
  dataZatwierdzenia: date(),
  dataPrzekazania: date(),
  przyczynaOpoznienia: text(),
  status: text().notNull(),
}).as(sql`
  select
    pp.id,
    pp.instancja_planu_id,
    pp.semestr_id,
    pp.data_zatwierdzenia,
    pp.data_przekazania,
    pp.przyczyna_opoznienia,
    case when pp.data_zatwierdzenia is null then 'wPrzygotowaniu' else 'zatwierdzony' end as status
  from plan_powierzen pp
`);

export const vPowierzenieZajec = pgView("v_powierzenie_zajec", {
  id: integer().notNull(),
  zapotrzebowanieId: integer().notNull(),
  prowadzacyId: integer().notNull(),
  liczbaGodzin: integer().notNull(),
  dataModyfikacji: timestamp({ withTimezone: true }).notNull(),
  poZatwierdzeniu: boolean().notNull(),
}).as(sql`
  select
    pz.id,
    pz.zapotrzebowanie_id,
    pz.prowadzacy_id,
    pz.liczba_godzin,
    pz.data_modyfikacji,
    coalesce(
      (pz.data_modyfikacji at time zone 'Europe/Warsaw')::date > pp.data_zatwierdzenia,
      false
    ) as po_zatwierdzeniu
  from powierzenie_zajec pz
  join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
  join plan_powierzen pp on pp.id = z.plan_powierzen_id
`);

export const vRoczneRozliczeniePensum = pgView("v_roczne_rozliczenie_pensum", {
  id: integer().notNull(),
  nauczycielAkademickiId: integer().notNull(),
  rokAkademickiId: integer().notNull(),
  pensumBazowe: integer().notNull(),
  pensumPoZnizkach: integer().notNull(),
  godzinyPowierzone: integer().notNull(),
  godzinyInne: integer().notNull(),
  godzinyRazem: integer().notNull(),
  brakujaceGodziny: integer().notNull(),
  godzinyPonadwymiarowe: integer().notNull(),
  limitGodzin: integer().notNull(),
  wymagaZgodyPisemnej: boolean().notNull(),
}).as(sql`
  select
    r.id,
    r.nauczyciel_akademicki_id,
    r.rok_akademicki_id,
    b.pensum_bazowe,
    pz.pensum_po_znizkach,
    gp.godziny_powierzone,
    gi.godziny_inne,
    gr.godziny_razem,
    greatest(pz.pensum_po_znizkach - gr.godziny_razem, 0) as brakujace_godziny,
    greatest(gr.godziny_razem - pz.pensum_po_znizkach, 0) as godziny_ponadwymiarowe,
    floor(b.pensum_bazowe * (
      case when r.zgoda_prorektora
        then coalesce(n.limit_ze_zgoda_prorektora, n.limit_maksymalny)
        else n.limit_maksymalny
      end
    ) / 100.0)::integer as limit_godzin,
    gr.godziny_razem * 100 > b.pensum_bazowe * g.prog_zgody_pisemnej as wymaga_zgody_pisemnej
  from roczne_rozliczenie_pensum r
  join norma_pensum n on n.id = r.norma_pensum_id
  join grupa_pracownicza g on g.id = n.grupa_pracownicza_id
  cross join lateral (
    select round(r.wymiar_etatu * n.pensum_bazowe)::integer as pensum_bazowe
  ) b
  cross join lateral (
    select
      coalesce(sum(zn.liczba_godzin) filter (where zn.podstawa <> 'wazneZadaniaUczelni'), 0) as ograniczone,
      coalesce(sum(zn.liczba_godzin) filter (where zn.podstawa = 'wazneZadaniaUczelni'), 0) as wazne_zadania
    from znizka_pensum zn
    where zn.roczne_rozliczenie_pensum_id = r.id
  ) z
  cross join lateral (
    select greatest(
      greatest(
        b.pensum_bazowe - z.ograniczone,
        round(b.pensum_bazowe * g.min_pensum_po_znizkach / 100)
      ) - z.wazne_zadania,
      0
    )::integer as pensum_po_znizkach
  ) pz
  cross join lateral (
    select coalesce(sum(pw.liczba_godzin), 0)::integer as godziny_powierzone
    from powierzenie_zajec pw
    join zapotrzebowanie zp on zp.id = pw.zapotrzebowanie_id
    join plan_powierzen pp on pp.id = zp.plan_powierzen_id
    join semestr s on s.id = pp.semestr_id
    where pw.prowadzacy_id = r.nauczyciel_akademicki_id
      and s.rok_akademicki_id = r.rok_akademicki_id
  ) gp
  cross join lateral (
    select coalesce(sum(ig.liczba_godzin), 0)::integer as godziny_inne
    from inne_godziny ig
    where ig.roczne_rozliczenie_pensum_id = r.id
  ) gi
  cross join lateral (select gp.godziny_powierzone + gi.godziny_inne as godziny_razem) gr
`);

export const vWersjaPropozycji = pgView("v_wersja_propozycji", {
  id: integer().notNull(),
  prowadzacyId: integer().notNull(),
  semestrId: integer().notNull(),
  numer: integer().notNull(),
  status: statusPropozycji().notNull(),
  aktualna: boolean().notNull(),
  wymagaZgodyPisemnej: boolean().notNull(),
}).as(sql`
  select
    w.id,
    w.prowadzacy_id,
    w.semestr_id,
    w.numer,
    w.status,
    w.numer = max(w.numer) over (partition by w.prowadzacy_id, w.semestr_id) as aktualna,
    coalesce(rr.wymaga_zgody_pisemnej, false) as wymaga_zgody_pisemnej
  from wersja_propozycji w
  join semestr s on s.id = w.semestr_id
  left join v_roczne_rozliczenie_pensum rr
    on rr.nauczyciel_akademicki_id = w.prowadzacy_id and rr.rok_akademicki_id = s.rok_akademicki_id
`);
