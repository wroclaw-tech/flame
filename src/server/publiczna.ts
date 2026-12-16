import "server-only";
import { eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { wersjaPropozycji } from "@/db/schema";
import { osoba } from "@/lib/format";
import type { RodzajSemestru, StatusPropozycji } from "@/lib/typy";
import { wczytajPropozycje } from "./propozycje";

export type Rozliczenie = {
  pensum: number; bazowe: number; prog: number; progGodzin: number; limit: number; powierzone: number; inne: number; razem: number; zgoda: boolean;
  zimowy: number; letni: number;
};

export async function rozliczenieRoku(prowadzacyId: number, rokId: number): Promise<Rozliczenie | null> {
  const [rozliczenie] = await db.execute<Rozliczenie>(sql`
    select v.pensum_po_znizkach as pensum, v.pensum_bazowe as bazowe, g.prog_zgody_pisemnej as prog,
      floor(v.pensum_bazowe * g.prog_zgody_pisemnej / 100.0)::int as "progGodzin", v.limit_godzin as limit,
      v.godziny_powierzone as powierzone, v.godziny_inne as inne, v.godziny_razem as razem, v.wymaga_zgody_pisemnej as zgoda,
      x.zimowy + i.zimowy as zimowy, x.letni + i.letni as letni
    from v_roczne_rozliczenie_pensum v
    join roczne_rozliczenie_pensum r on r.id = v.id
    join norma_pensum n on n.id = r.norma_pensum_id
    join grupa_pracownicza g on g.id = n.grupa_pracownicza_id
    cross join lateral (
      select coalesce(sum(pz.liczba_godzin) filter (where se.rodzaj = 'zimowy'), 0)::int as zimowy,
        coalesce(sum(pz.liczba_godzin) filter (where se.rodzaj = 'letni'), 0)::int as letni
      from powierzenie_zajec pz
      join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
      join plan_powierzen pp on pp.id = z.plan_powierzen_id
      join semestr se on se.id = pp.semestr_id
      where pz.prowadzacy_id = v.nauczyciel_akademicki_id and se.rok_akademicki_id = v.rok_akademicki_id
    ) x
    cross join lateral (
      select coalesce(sum(liczba_godzin) filter (where semestr = 'zimowy'), 0)::int as zimowy,
        coalesce(sum(liczba_godzin) filter (where semestr = 'letni'), 0)::int as letni
      from inne_godziny where roczne_rozliczenie_pensum_id = v.id
    ) i
    where v.nauczyciel_akademicki_id = ${prowadzacyId} and v.rok_akademicki_id = ${rokId}
  `);
  return rozliczenie ?? null;
}

export async function pobierzPropozycjePoTokenie(token: string) {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)) return null;
  const [w] = await db.select().from(wersjaPropozycji).where(eq(wersjaPropozycji.token, token));
  if (!w) return null;
  const wszystkie = await wczytajPropozycje(db, w.semestrId, w.prowadzacyId);
  const { token: _, ...propozycja } = wszystkie.find((p) => p.id === w.id)!;
  const p = (await db.query.prowadzacy.findFirst({ where: (t, { eq }) => eq(t.id, w.prowadzacyId), with: { wydzial: true } }))!;
  const [s] = await db.execute<{ oznaczenie: string; rodzaj: RodzajSemestru; rok: string; rokId: number }>(sql`
    select v.oznaczenie, v.rodzaj, r.oznaczenie as rok, r.id as "rokId" from v_semestr v join rok_akademicki r on r.id = v.rok_akademicki_id where v.id = ${w.semestrId}
  `);
  const rozliczenie = await rozliczenieRoku(w.prowadzacyId, s!.rokId);
  return {
    propozycja,
    osoba: osoba(p),
    wydzial: p.wydzial.nazwa,
    semestr: s!.oznaczenie,
    rok: s!.rok,
    rozliczenie,
    stan: ustalStan(propozycja),
  };
}
export type PublicznaPropozycja = NonNullable<Awaited<ReturnType<typeof pobierzPropozycjePoTokenie>>>;

function ustalStan(p: { aktualna: boolean; status: StatusPropozycji; poTerminie: boolean }) {
  if (!p.aktualna) return "nowsza" as const;
  if (p.status !== "wyslana") return "zamknieta" as const;
  return p.poTerminie ? ("poTerminie" as const) : ("otwarta" as const);
}
