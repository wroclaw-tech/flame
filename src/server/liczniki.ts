import "server-only";
import { sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";

export async function pobierzLiczniki(semestrId: number, wydzialId: number | null) {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const [w] = await db.execute<{ uwagi: number; zgloszenia: number }>(sql`
    select
      (select count(*) from wersja_propozycji w join prowadzacy p on p.id = w.prowadzacy_id
        where w.status = 'zgloszonoUwagi' and w.semestr_id = ${semestrId} and p.wydzial_id = ${wydzialId})::int as uwagi,
      (select count(*) from zgloszenie_dorobienia_grupy g
        join zapotrzebowanie z on z.id = g.zapotrzebowanie_id
        join plan_powierzen pp on pp.id = z.plan_powierzen_id
        join instancja_planu i on i.id = pp.instancja_planu_id
        join plan_studiow ps on ps.id = i.plan_studiow_id
        join kierunek k on k.id = ps.kierunek_id
        where g.status = 'oczekujace' and (${wydzialId}::int is null or k.wydzial_id = ${wydzialId}))::int as zgloszenia
  `);
  return { uwagi: w!.uwagi, zgloszenia: w!.zgloszenia };
}
