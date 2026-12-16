"use server";

import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@/db/client";
import { instancjaPlanu, planPowierzen, powierzenieZajec, rokAkademicki, semestr, zapotrzebowanie } from "@/db/schema";
import { dzisiaj, h, odmiana } from "@/lib/format";
import { akcja } from "../akcja";
import { BladReguly } from "../blad";
import { ocenPlan, powiadomDzialKsztalcenia, trescZatwierdzenia } from "../plany";
import { sprawdzLimity } from "../reguly";

const ODP = ["osobaDokonujacaPowierzen" as const];
const id = z.number().int();

export const sprawdzPlan = akcja(
  z.object({ planId: id }),
  ODP,
  async ({ planId }, { tx, wydzialId }) => ({ dane: await ocenPlan(tx, planId, wydzialId) }),
  { tylkoOdczyt: true },
);

export const zatwierdzPlan = akcja(
  z.object({ planId: id, przyczyna: z.string().trim().max(1000) }),
  ODP,
  async ({ planId, przyczyna }, { tx, wydzialId, zapisz }) => {
    await tx.select().from(planPowierzen).where(eq(planPowierzen.id, planId)).for("update");
    const ocena = await ocenPlan(tx, planId, wydzialId);
    if (ocena.zatwierdzony) throw new BladReguly("Ten plan jest już zatwierdzony.", "konflikt");
    if (ocena.blokady.length) throw new BladReguly(`Nie można zatwierdzić planu: ${ocena.blokady[0]!.tekst}`);
    if (ocena.poTerminie && przyczyna.length < 10) {
      throw new BladReguly("Termin przekazania minął. Podaj przyczynę opóźnienia (co najmniej 10 znaków)");
    }
    await tx
      .update(planPowierzen)
      .set({
        dataZatwierdzenia: dzisiaj(),
        dataPrzekazania: dzisiaj(),
        przyczynaOpoznienia: ocena.poTerminie ? przyczyna : null,
      })
      .where(eq(planPowierzen.id, planId));
    await powiadomDzialKsztalcenia(tx, {
      wydzialId,
      semestrId: ocena.semestrId,
      rodzaj: "zatwierdzeniePlanu",
      temat: `Zatwierdzono plan powierzeń ${ocena.nazwa}, semestr ${ocena.semestr}`,
      tresc: trescZatwierdzenia(ocena, ocena.poTerminie ? przyczyna : undefined),
    });
    await zapisz("Zatwierdzenie planu", `${ocena.nazwa}, semestr ${ocena.semestr}`);
    return { komunikat: "Plan został zatwierdzony i przekazany do działu kształcenia" };
  },
);

type Instancja = { id: number; planStudiowId: number; wydzialId: number; oznaczenie: string; start: string; rodzaj: string };

const instancja = async (tx: Tx, instancjaId: number, wydzialId: number) => {
  const [i] = await tx.execute<Instancja>(sql`
    select i.id, i.plan_studiow_id as "planStudiowId", k.wydzial_id as "wydzialId", i.oznaczenie,
      r.data_rozpoczecia::text as start, s.rodzaj
    from instancja_planu i
    join plan_studiow ps on ps.id = i.plan_studiow_id
    join kierunek k on k.id = ps.kierunek_id
    join semestr s on s.id = i.semestr_rozpoczecia_id
    join rok_akademicki r on r.id = s.rok_akademicki_id
    where i.id = ${instancjaId}
  `);
  if (!i) throw new BladReguly("Nie ma takiej instancji planu.");
  if (i.wydzialId !== wydzialId) throw new BladReguly("To plan innego wydziału.");
  return i;
};

async function dodajPlany(tx: Tx, instancjaId: number, studenci: number, tylkoSemestr?: number) {
  const utworzone = await tx.execute<{ id: number }>(sql`
    with etapy as (
      select e.id as etap_id, s.id as semestr_id
      from instancja_planu i
      join semestr sr on sr.id = i.semestr_rozpoczecia_id
      join rok_akademicki rr on rr.id = sr.rok_akademicki_id
      join etap e on e.plan_studiow_id = i.plan_studiow_id
      join semestr s on true
      join rok_akademicki r on r.id = s.rok_akademicki_id
      where i.id = ${instancjaId}
        and e.numer = 2 * (extract(year from r.data_rozpoczecia) - extract(year from rr.data_rozpoczecia))
          + (s.rodzaj = 'letni')::int - (sr.rodzaj = 'letni')::int + 1
        ${tylkoSemestr ? sql`and s.id = ${tylkoSemestr}` : sql``}
    ), nowe as (
      insert into plan_powierzen (instancja_planu_id, semestr_id)
      select ${instancjaId}, semestr_id from etapy
      on conflict (instancja_planu_id, semestr_id) do nothing
      returning id, semestr_id
    ), zapotrzebowania as (
      insert into zapotrzebowanie (plan_powierzen_id, forma_zajec_id, liczba_studentow)
      select n.id, f.id, ${studenci}::int
      from nowe n
      join etapy e on e.semestr_id = n.semestr_id
      join etap_kurs ek on ek.etap_id = e.etap_id
      join forma_zajec f on f.kurs_id = ek.kurs_id
    )
    select id from nowe
  `);
  return utworzone.length;
}

export const utworzInstancje = akcja(
  z.object({
    planStudiowId: id,
    semestrRozpoczeciaId: id,
    oznaczenie: z.string().trim().min(3, "Podaj oznaczenie naboru").max(100),
    studenci: z.number("Podaj liczbę studentów").int().min(0).max(5000),
  }),
  ODP,
  async ({ studenci, ...dane }, { tx, wydzialId, zapisz }) => {
    const [plan] = await tx.execute<{ wydzial: number }>(sql`
      select k.wydzial_id as wydzial from plan_studiow ps join kierunek k on k.id = ps.kierunek_id where ps.id = ${dane.planStudiowId}
    `);
    if (plan?.wydzial !== wydzialId) throw new BladReguly("Wybierz plan studiów swojego wydziału.");
    const [istnieje] = await tx
      .select({ id: instancjaPlanu.id })
      .from(instancjaPlanu)
      .where(
        and(eq(instancjaPlanu.planStudiowId, dane.planStudiowId), eq(instancjaPlanu.semestrRozpoczeciaId, dane.semestrRozpoczeciaId)),
      );
    if (istnieje) throw new BladReguly("Ten nabór już istnieje.");
    const [nowa] = await tx.insert(instancjaPlanu).values(dane).returning();
    const plany = await dodajPlany(tx, nowa!.id, studenci);
    await zapisz("Nowa instancja planu", `${dane.oznaczenie}, utworzono plany: ${plany}`);
    return { komunikat: `Utworzono nabór i ${odmiana(plany, "plan powierzeń", "plany powierzeń", "planów powierzeń")}` };
  },
);

export const utworzPlan = akcja(
  z.object({ instancjaId: id, semestrId: id, studenci: z.number().int().min(0).max(5000) }),
  ODP,
  async ({ instancjaId, semestrId, studenci }, { tx, wydzialId, zapisz }) => {
    const i = await instancja(tx, instancjaId, wydzialId);
    if (!(await dodajPlany(tx, instancjaId, studenci, semestrId))) {
      throw new BladReguly("Plan już istnieje albo program tego naboru nie ma etapu w wybranym semestrze.");
    }
    await zapisz("Nowy plan powierzeń", i.oznaczenie);
    return { komunikat: "Plan powierzeń został utworzony" };
  },
);

export const uzupelnijZapotrzebowanie = akcja(
  z.object({ planId: id, studenci: z.number().int().min(0).max(5000) }),
  ODP,
  async ({ planId, studenci }, { tx, wydzialId, zapisz }) => {
    const ocena = await ocenPlan(tx, planId, wydzialId);
    if (ocena.zatwierdzony) throw new BladReguly("Plan jest już zatwierdzony.");
    const dodane = await tx.execute(sql`
      insert into zapotrzebowanie (plan_powierzen_id, forma_zajec_id, liczba_studentow)
      select pp.id, f.id, ${studenci}::int
      from plan_powierzen pp
      join semestr s on s.id = pp.semestr_id
      join rok_akademicki r on r.id = s.rok_akademicki_id
      join instancja_planu i on i.id = pp.instancja_planu_id
      join semestr sr on sr.id = i.semestr_rozpoczecia_id
      join rok_akademicki rr on rr.id = sr.rok_akademicki_id
      join etap e on e.plan_studiow_id = i.plan_studiow_id
        and e.numer = 2 * (extract(year from r.data_rozpoczecia) - extract(year from rr.data_rozpoczecia))
          + (s.rodzaj = 'letni')::int - (sr.rodzaj = 'letni')::int + 1
      join etap_kurs ek on ek.etap_id = e.id
      join forma_zajec f on f.kurs_id = ek.kurs_id
      where pp.id = ${planId}
      on conflict (plan_powierzen_id, forma_zajec_id) do nothing
      returning id
    `);
    if (dodane.length) await zapisz("Zapotrzebowanie", `${ocena.nazwa}: dodano formy zajęć: ${dodane.length}`);
    return { komunikat: dodane.length ? `Dodane formy zajęć: ${dodane.length}` : "Plan zawiera już wszystkie formy zajęć z programu" };
  },
);

export const usunPozycje = akcja(z.object({ zapotrzebowanieId: id }), ODP, async ({ zapotrzebowanieId }, { tx, wydzialId, zapisz }) => {
  const [z0] = await tx.select().from(zapotrzebowanie).where(eq(zapotrzebowanie.id, zapotrzebowanieId));
  if (!z0) throw new BladReguly("Ta pozycja już nie istnieje.");
  const ocena = await ocenPlan(tx, z0.planPowierzenId, wydzialId);
  if (ocena.zatwierdzony) throw new BladReguly("Plan jest już zatwierdzony.");
  const powierzenia = await tx.select().from(powierzenieZajec).where(eq(powierzenieZajec.zapotrzebowanieId, zapotrzebowanieId));
  if (powierzenia.length) throw new BladReguly("Najpierw zdejmij godziny prowadzącym w tej pozycji.");
  await tx.delete(zapotrzebowanie).where(eq(zapotrzebowanie.id, zapotrzebowanieId));
  await zapisz("Zapotrzebowanie", `${ocena.nazwa}: usunięto pozycję planu`);
  return { komunikat: "Pozycja została usunięta z planu" };
});

export const usunPlan = akcja(z.object({ planId: id }), ODP, async ({ planId }, { tx, wydzialId, zapisz }) => {
  const ocena = await ocenPlan(tx, planId, wydzialId);
  if (ocena.zatwierdzony) throw new BladReguly("Zatwierdzonego planu nie można usunąć.");
  const [n] = await tx.execute<{ godziny: number }>(sql`
    select coalesce(sum(pz.liczba_godzin), 0)::int as godziny from powierzenie_zajec pz
    join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id where z.plan_powierzen_id = ${planId}
  `);
  if (n!.godziny) throw new BladReguly(`Plan ma powierzone ${h(n!.godziny)}. Najpierw zdejmij obsadę.`);
  await tx.delete(planPowierzen).where(eq(planPowierzen.id, planId));
  await zapisz("Usunięcie planu", `${ocena.nazwa}, semestr ${ocena.semestr}`);
  return { komunikat: "Plan powierzeń został usunięty" };
});

export const skopiujZPoprzedniegoRoku = akcja(
  z.object({ planId: id, grupy: z.boolean() }),
  ODP,
  async ({ planId, grupy }, { tx, wydzialId, zapisz }) => {
    const ocena = await ocenPlan(tx, planId, wydzialId);
    if (ocena.zatwierdzony) throw new BladReguly("Plan jest już zatwierdzony.");
    const zrodla = await tx.execute<{ cel: number; rokId: number; zrodlo: number }>(sql`
      with cel as (
        select pp.id, s.rok_akademicki_id, s.rodzaj, r.data_rozpoczecia, i.plan_studiow_id, k.id as kierunek_id, ps.stopien, ps.forma_studiow
        from plan_powierzen pp
        join semestr s on s.id = pp.semestr_id
        join rok_akademicki r on r.id = s.rok_akademicki_id
        join instancja_planu i on i.id = pp.instancja_planu_id
        join plan_studiow ps on ps.id = i.plan_studiow_id
        join kierunek k on k.id = ps.kierunek_id
        where pp.id = ${planId}
      )
      select z.id as cel, cel.rok_akademicki_id as "rokId", zp.id as zrodlo
      from cel
      join zapotrzebowanie z on z.plan_powierzen_id = cel.id
      join semestr s on s.rodzaj = cel.rodzaj
      join rok_akademicki r on r.id = s.rok_akademicki_id
        and extract(year from r.data_rozpoczecia) = extract(year from cel.data_rozpoczecia) - 1
      join plan_powierzen pp on pp.semestr_id = s.id
      join instancja_planu i on i.id = pp.instancja_planu_id
      join plan_studiow ps on ps.id = i.plan_studiow_id and ps.kierunek_id = cel.kierunek_id
        and ps.stopien = cel.stopien and ps.forma_studiow = cel.forma_studiow
      join zapotrzebowanie zp on zp.plan_powierzen_id = pp.id and zp.forma_zajec_id = z.forma_zajec_id
    `);
    if (!zrodla.length) throw new BladReguly("W poprzednim roku nie ma planu z tymi samymi formami zajęć.");

    let skopiowane = 0;
    const osoby = new Set<number>();
    for (const { cel, zrodlo } of zrodla) {
      if (grupy) {
        await tx.execute(sql`
          update zapotrzebowanie z set rzeczywista_liczba_grup = p.rzeczywista_liczba_grup, liczba_studentow = p.liczba_studentow
          from zapotrzebowanie p where z.id = ${cel} and p.id = ${zrodlo}
            and not exists (select 1 from powierzenie_zajec x where x.zapotrzebowanie_id = z.id)
        `);
      }
      const [stan] = await tx.execute<{ wolne: number }>(
        sql`select godziny_nieobsadzone as wolne from v_zapotrzebowanie where id = ${cel}`,
      );
      let wolne = stan!.wolne;
      const dawne = await tx.select().from(powierzenieZajec).where(eq(powierzenieZajec.zapotrzebowanieId, zrodlo));
      const obecne = await tx.select().from(powierzenieZajec).where(eq(powierzenieZajec.zapotrzebowanieId, cel));
      if (obecne.length) continue;
      for (const p of dawne) {
        const liczbaGodzin = Math.min(wolne, p.liczbaGodzin);
        if (liczbaGodzin <= 0) break;
        await tx.insert(powierzenieZajec).values({ zapotrzebowanieId: cel, prowadzacyId: p.prowadzacyId, liczbaGodzin });
        wolne -= liczbaGodzin;
        skopiowane += liczbaGodzin;
        osoby.add(p.prowadzacyId);
      }
    }
    await sprawdzLimity(tx, zrodla[0]!.rokId, [...osoby]);
    if (!skopiowane) throw new BladReguly("Nie ma czego skopiować: pozycje są już obsadzone albo rok temu nie miały obsady.");
    await zapisz("Kopiowanie z poprzedniego roku", `${ocena.nazwa}: skopiowano ${h(skopiowane)}`);
    return { komunikat: `Skopiowano ${h(skopiowane)} z poprzedniego roku` };
  },
);

export const przygotujNastepnyRok = akcja(
  z.object({ kopiujRozliczenia: z.boolean() }),
  ["osobaDokonujacaPowierzen", "administrator"],
  async ({ kopiujRozliczenia }, { tx, zapisz }) => {
    const [ostatni] = await tx.execute<{ id: number; rok: number; oznaczenie: string }>(sql`
      select id, extract(year from data_rozpoczecia)::int as rok, oznaczenie from rok_akademicki
      order by data_rozpoczecia desc limit 1 for update
    `);
    const biezacyRok = Number(dzisiaj().slice(0, 4));
    if (!ostatni || ostatni.rok > biezacyRok) throw new BladReguly("Następny rok akademicki jest już przygotowany.");
    const start = ostatni.rok + 1;
    const oznaczenie = `${start}/${String(start + 1).slice(2)}`;
    const [rok] = await tx.insert(rokAkademicki).values({ oznaczenie, dataRozpoczecia: `${start}-10-01` }).returning();
    await tx.insert(semestr).values([
      { rokAkademickiId: rok!.id, rodzaj: "zimowy", terminPrzekazaniaPowierzen: `${start}-10-22` },
      { rokAkademickiId: rok!.id, rodzaj: "letni", terminPrzekazaniaPowierzen: `${start + 1}-03-20` },
    ]);
    if (kopiujRozliczenia) {
      await tx.execute(sql`
        with nowe as (
          insert into roczne_rozliczenie_pensum (nauczyciel_akademicki_id, rok_akademicki_id, norma_pensum_id, wymiar_etatu)
          select nauczyciel_akademicki_id, ${rok!.id}, norma_pensum_id, wymiar_etatu
          from roczne_rozliczenie_pensum where rok_akademicki_id = ${ostatni.id}
          returning id, nauczyciel_akademicki_id
        )
        insert into znizka_pensum (roczne_rozliczenie_pensum_id, podstawa, opis, liczba_godzin)
        select n.id, z.podstawa, z.opis, z.liczba_godzin
        from nowe n
        join roczne_rozliczenie_pensum r on r.nauczyciel_akademicki_id = n.nauczyciel_akademicki_id and r.rok_akademicki_id = ${ostatni.id}
        join znizka_pensum z on z.roczne_rozliczenie_pensum_id = r.id
      `);
    }
    const instancje = await tx.select({ id: instancjaPlanu.id }).from(instancjaPlanu);
    for (const i of instancje) await dodajPlanyZeStudentami(tx, i.id, rok!.id);
    await zapisz("Nowy rok akademicki", oznaczenie);
    return { komunikat: `Przygotowano rok akademicki ${oznaczenie}` };
  },
);

async function dodajPlanyZeStudentami(tx: Tx, instancjaId: number, rokId: number) {
  const [ostatni] = await tx.execute<{ studenci: number }>(sql`
    select coalesce(max(z.liczba_studentow), 0)::int as studenci from zapotrzebowanie z
    join plan_powierzen pp on pp.id = z.plan_powierzen_id
    where pp.instancja_planu_id = ${instancjaId}
  `);
  const semestry = await tx.select({ id: semestr.id }).from(semestr).where(eq(semestr.rokAkademickiId, rokId));
  for (const s of semestry) await dodajPlany(tx, instancjaId, ostatni?.studenci ?? 0, s.id);
}
