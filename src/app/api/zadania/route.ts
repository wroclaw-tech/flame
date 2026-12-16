import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { wykonajZadaniaTerminowe } from "@/server/terminy";

export async function POST(zadanie: Request) {
  const sekret = process.env.ZADANIA_SEKRET;
  const oczekiwane = Buffer.from(`Bearer ${sekret}`);
  const podane = Buffer.from(zadanie.headers.get("authorization") ?? "");
  if (!sekret || oczekiwane.length !== podane.length || !timingSafeEqual(oczekiwane, podane)) {
    return new Response("Brak dostępu", { status: 401 });
  }
  const wynik = await wykonajZadaniaTerminowe();
  revalidateTag("dane", { expire: 0 });
  return Response.json(wynik);
}
