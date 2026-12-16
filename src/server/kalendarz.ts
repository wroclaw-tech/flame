import "server-only";
import { sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import type { Semestr } from "@/lib/typy";

export async function pobierzSemestry(): Promise<{ semestry: Semestr[]; biezacyId: number | null }> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const wiersze = await db.execute<{
    id: number;
    rok_id: number;
    rok: string;
    rodzaj: Semestr["rodzaj"];
    oznaczenie: string;
    termin: string;
    minal: boolean;
  }>(sql`
    select s.id, s.rok_akademicki_id as rok_id, r.oznaczenie as rok, s.rodzaj, v.oznaczenie,
      s.termin_przekazania_powierzen::text as termin,
      s.termin_przekazania_powierzen < (now() at time zone 'Europe/Warsaw')::date as minal
    from semestr s
    join v_semestr v on v.id = s.id
    join rok_akademicki r on r.id = s.rok_akademicki_id
    order by s.termin_przekazania_powierzen
  `);
  return {
    semestry: wiersze.map(({ rok_id, minal: _, ...s }) => ({ ...s, rokId: rok_id })),
    biezacyId: wiersze.find((s) => !s.minal)?.id ?? null,
  };
}

export async function rokPlanu(planId: number): Promise<number | null> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const [w] = await db.execute<{ rok: number }>(sql`
    select s.rok_akademicki_id as rok from plan_powierzen pp join semestr s on s.id = pp.semestr_id where pp.id = ${planId}
  `);
  return w?.rok ?? null;
}

export type ProgramDoNaboru = { id: number; nazwa: string };
export type Nabor = { id: number; planStudiowId: number; oznaczenie: string; semestry: number[] };

export async function pobierzNabory(wydzialId: number): Promise<{ programy: ProgramDoNaboru[]; nabory: Nabor[] }> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const [programy, nabory] = await Promise.all([
    db.execute<ProgramDoNaboru>(sql`
      select ps.id, k.skrot || ' ' || ps.stopien || ' st., ' || ps.forma_studiow || ', od ' || ps.obowiazuje_od as nazwa
      from plan_studiow ps join kierunek k on k.id = ps.kierunek_id where k.wydzial_id = ${wydzialId} order by nazwa
    `),
    db.execute<Nabor>(sql`
      select i.id, i.plan_studiow_id as "planStudiowId", i.oznaczenie,
        coalesce(array_agg(pp.semestr_id) filter (where pp.id is not null), '{}') as semestry
      from instancja_planu i
      join plan_studiow ps on ps.id = i.plan_studiow_id
      join kierunek k on k.id = ps.kierunek_id
      left join plan_powierzen pp on pp.instancja_planu_id = i.id
      where k.wydzial_id = ${wydzialId} group by i.id order by i.oznaczenie
    `),
  ]);
  return { programy: [...programy], nabory: [...nabory] };
}
