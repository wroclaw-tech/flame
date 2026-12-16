import "server-only";
import { desc, eq, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { wiadomosc, zdarzenie } from "@/db/schema";

export async function pobierzWiadomosci(wydzialId: number) {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const lista = await db.select().from(wiadomosc).where(eq(wiadomosc.wydzialId, wydzialId)).orderBy(desc(wiadomosc.id)).limit(1000);
  return lista.map((w) => ({ ...w, utworzono: w.utworzono.toISOString(), wyslano: w.wyslano?.toISOString() ?? null }));
}
export type Wiadomosc = Awaited<ReturnType<typeof pobierzWiadomosci>>[number];

export async function pobierzHistorie(wydzialId: number | null) {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const lista = await db
    .select({ id: zdarzenie.id, data: zdarzenie.data, kto: zdarzenie.kto, akcja: zdarzenie.akcja, opis: zdarzenie.opis })
    .from(zdarzenie)
    .where(wydzialId ? or(eq(zdarzenie.wydzialId, wydzialId), sql`${zdarzenie.akcja} = 'Nowy rok akademicki'`) : undefined)
    .orderBy(desc(zdarzenie.id))
    .limit(2000);
  return lista.map((z) => ({ ...z, data: z.data.toISOString() }));
}
export type Zdarzenie = Awaited<ReturnType<typeof pobierzHistorie>>[number];
