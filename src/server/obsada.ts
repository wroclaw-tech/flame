import "server-only";
import { sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import type { Obsada, Osoba, Plan, Powierzenie, Pozycja, Preferencja, Rozliczenie } from "@/lib/typy";
import { pobierzSemestry } from "./kalendarz";

export async function pobierzObsade(wydzialId: number, rokId: number): Promise<Obsada> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return wczytajObsade(wydzialId, rokId);
}

export async function wczytajObsade(wydzialId: number, rokId: number): Promise<Obsada> {
  const [{ semestry }, plany, wiersze, powierzenia, osoby, rozliczenia, inne, poza, kompetencje, preferencje] =
    await Promise.all([
      pobierzSemestry(),
      db.execute<Plan>(sql`
        select pp.id, pp.semestr_id as "semestrId", ps.id as "planStudiowId", k.nazwa as kierunek, k.skrot,
          ps.stopien, ps.forma_studiow as "formaStudiow", i.oznaczenie as nabor,
          (2 * (extract(year from ro.data_rozpoczecia) - extract(year from rr.data_rozpoczecia))
            + (s.rodzaj = 'letni')::int - (sr.rodzaj = 'letni')::int + 1)::int as etap,
          s.termin_przekazania_powierzen::text as termin,
          pp.data_zatwierdzenia::text as "dataZatwierdzenia", pp.data_przekazania::text as "dataPrzekazania",
          pp.przyczyna_opoznienia as "przyczynaOpoznienia"
        from plan_powierzen pp
        join semestr s on s.id = pp.semestr_id
        join rok_akademicki ro on ro.id = s.rok_akademicki_id
        join instancja_planu i on i.id = pp.instancja_planu_id
        join semestr sr on sr.id = i.semestr_rozpoczecia_id
        join rok_akademicki rr on rr.id = sr.rok_akademicki_id
        join plan_studiow ps on ps.id = i.plan_studiow_id
        join kierunek k on k.id = ps.kierunek_id
        where s.rok_akademicki_id = ${rokId} and k.wydzial_id = ${wydzialId}
        order by k.skrot, ps.stopien, "etap", i.oznaczenie
      `),
      db.execute<Omit<Pozycja, "powierzenia">>(sql`
        select z.id, z.plan_powierzen_id as "planId", k.id as "kursId", k.kod, k.nazwa as kurs, f.rodzaj as forma,
          f.liczba_godzin as "godzinyGrupy", z.liczba_studentow as studenci, z.liczba_grup as grupy,
          z.rzeczywista_liczba_grup is not null as "grupyReczne", zt.notatka
        from v_zapotrzebowanie z
        join zapotrzebowanie zt on zt.id = z.id
        join forma_zajec f on f.id = z.forma_zajec_id
        join kurs k on k.id = f.kurs_id
        join plan_powierzen pp on pp.id = z.plan_powierzen_id
        join semestr s on s.id = pp.semestr_id
        join instancja_planu i on i.id = pp.instancja_planu_id
        join plan_studiow ps on ps.id = i.plan_studiow_id
        join kierunek ki on ki.id = ps.kierunek_id
        where s.rok_akademicki_id = ${rokId} and ki.wydzial_id = ${wydzialId}
        order by k.nazwa, k.kod, f.rodzaj
      `),
      db.execute<Powierzenie & { zapotrzebowanieId: number }>(sql`
        select v.id, v.zapotrzebowanie_id as "zapotrzebowanieId", v.prowadzacy_id as "prowadzacyId",
          v.liczba_godzin as godziny, v.po_zatwierdzeniu as "poZatwierdzeniu", pz.notatka
        from v_powierzenie_zajec v
        join powierzenie_zajec pz on pz.id = v.id
        join zapotrzebowanie z on z.id = v.zapotrzebowanie_id
        join plan_powierzen pp on pp.id = z.plan_powierzen_id
        join semestr s on s.id = pp.semestr_id
        where s.rok_akademicki_id = ${rokId}
        order by v.id
      `),
      db.execute<Omit<Osoba, "rozliczenie" | "pozaWydzialem">>(sql`
        select p.id, p.tytul, p.imie, p.nazwisko, p.adres_email as email, p.katedra, p.wydzial_id as "wydzialId",
          n.prowadzacy_id is not null as nauczyciel
        from prowadzacy p
        left join nauczyciel_akademicki n on n.prowadzacy_id = p.id
        order by p.nazwisko collate "pl-PL-x-icu", p.imie collate "pl-PL-x-icu"
      `),
      db.execute<Omit<Rozliczenie, "inne"> & { nauczycielId: number }>(sql`
        select r.id, v.nauczyciel_akademicki_id as "nauczycielId", g.nazwa as grupa, n.stanowisko,
          r.wymiar_etatu::float8 as etat, v.pensum_bazowe as "pensumBazowe", v.pensum_po_znizkach as pensum,
          g.prog_zgody_pisemnej as prog, floor(v.pensum_bazowe * g.prog_zgody_pisemnej / 100.0)::int as "progGodzin",
          v.limit_godzin as limit, r.zgoda_prorektora as "zgodaProrektora",
          coalesce((select sum(zn.liczba_godzin) from znizka_pensum zn
            where zn.roczne_rozliczenie_pensum_id = r.id), 0)::int as znizki
        from v_roczne_rozliczenie_pensum v
        join roczne_rozliczenie_pensum r on r.id = v.id
        join norma_pensum n on n.id = r.norma_pensum_id
        join grupa_pracownicza g on g.id = n.grupa_pracownicza_id
        where r.rok_akademicki_id = ${rokId}
      `),
      db.execute<{ rozliczenieId: number; semestr: "zimowy" | "letni"; godziny: number }>(sql`
        select i.roczne_rozliczenie_pensum_id as "rozliczenieId", i.semestr, sum(i.liczba_godzin)::int as godziny
        from inne_godziny i
        join roczne_rozliczenie_pensum r on r.id = i.roczne_rozliczenie_pensum_id
        where r.rok_akademicki_id = ${rokId}
        group by 1, 2
      `),
      db.execute<{ prowadzacyId: number; semestr: "zimowy" | "letni"; godziny: number }>(sql`
        select pz.prowadzacy_id as "prowadzacyId", s.rodzaj as semestr, sum(pz.liczba_godzin)::int as godziny
        from powierzenie_zajec pz
        join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
        join plan_powierzen pp on pp.id = z.plan_powierzen_id
        join semestr s on s.id = pp.semestr_id
        join instancja_planu i on i.id = pp.instancja_planu_id
        join plan_studiow ps on ps.id = i.plan_studiow_id
        join kierunek k on k.id = ps.kierunek_id
        where s.rok_akademicki_id = ${rokId} and k.wydzial_id <> ${wydzialId}
        group by 1, 2
      `),
      db.execute<{ prowadzacyId: number; kursId: number }>(sql`
        select prowadzacy_id as "prowadzacyId", kurs_id as "kursId" from kompetencja
      `),
      db.execute<Preferencja & { semestrId: number }>(sql`
        select pr.prowadzacy_id as "prowadzacyId", pr.kurs_id as "kursId", pr.preferowana_forma as forma,
          pr.opis_dostepnosci as opis, pr.semestr_id as "semestrId"
        from preferencja_prowadzacego pr
        join semestr s on s.id = pr.semestr_id
        where s.rok_akademicki_id = ${rokId}
      `),
    ]);

  const wgPozycji = new Map<number, Powierzenie[]>();
  for (const { zapotrzebowanieId, ...p } of powierzenia) {
    wgPozycji.set(zapotrzebowanieId, [...(wgPozycji.get(zapotrzebowanieId) ?? []), p]);
  }
  const pozycje = wiersze.map((w) => ({ ...w, powierzenia: wgPozycji.get(w.id) ?? [] }));

  const kursy = new Set(pozycje.map((p) => p.kursId));
  const wgKursu: Record<number, number[]> = {};
  const zwiazani = new Set(pozycje.flatMap((p) => p.powierzenia.map((x) => x.prowadzacyId)));
  for (const { prowadzacyId, kursId } of kompetencje) {
    if (!kursy.has(kursId)) continue;
    (wgKursu[kursId] ??= []).push(prowadzacyId);
    zwiazani.add(prowadzacyId);
  }

  const rozliczenieOsoby = new Map(rozliczenia.map((r) => [r.nauczycielId, r]));
  return {
    semestry: semestry.filter((s) => s.rokId === rokId),
    plany: [...plany],
    pozycje,
    kompetencje: wgKursu,
    preferencje: preferencje.map(({ semestrId: _, ...p }) => p),
    osoby: osoby
      .filter((o) => o.wydzialId === wydzialId || zwiazani.has(o.id))
      .map((o) => {
        const r = rozliczenieOsoby.get(o.id);
        const suma = (lista: { semestr: string; godziny: number }[], semestr: string) =>
          lista.filter((x) => x.semestr === semestr).reduce((s, x) => s + x.godziny, 0);
        const inneOsoby = r ? inne.filter((x) => x.rozliczenieId === r.id) : [];
        const pozaOsoby = poza.filter((x) => x.prowadzacyId === o.id);
        const { nauczycielId: _, ...rozliczenie } = r ?? { nauczycielId: 0 };
        return {
          ...o,
          pozaWydzialem: { zimowy: suma(pozaOsoby, "zimowy"), letni: suma(pozaOsoby, "letni") },
          rozliczenie: r
            ? { ...(rozliczenie as Rozliczenie), inne: { zimowy: suma(inneOsoby, "zimowy"), letni: suma(inneOsoby, "letni") } }
            : null,
        };
      }),
  };
}
