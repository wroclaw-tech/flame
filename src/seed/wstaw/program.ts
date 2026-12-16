import * as schema from "../../db/schema";
import type { Dane } from "../dane";
import { indeks, type Tx } from "./wspolne";

export async function wstawProgram(tx: Tx, { wydzialy, kierunki, kursy, planyStudiow }: Dane) {
  const wydzialId = indeks<number>("wydzial");
  for (const w of await tx.insert(schema.wydzial).values(wydzialy).returning()) wydzialId.set(w.skrot, w.id);

  const kierunekId = indeks<number>("kierunek");
  for (const k of kierunki) {
    const [wiersz] = await tx
      .insert(schema.kierunek)
      .values({ wydzialId: wydzialId.get(k.wydzial), nazwa: k.nazwa, skrot: k.skrot })
      .returning();
    kierunekId.set(k.skrot, wiersz!.id);
  }

  const kursId = indeks<number>("kurs");
  const nazwaKursu = indeks<string>("nazwa kursu");
  const formaZajecId = indeks<number>("forma zajec");
  for (const k of kursy) {
    const [wiersz] = await tx
      .insert(schema.kurs)
      .values({ kod: k.kod, nazwa: k.nazwa, punktyEcts: k.punktyEcts, ogolny: k.ogolny ?? false })
      .returning();
    kursId.set(k.kod, wiersz!.id);
    nazwaKursu.set(k.kod, k.nazwa);
    const formy = Object.entries(k.formy).map(([rodzaj, liczbaGodzin]) => ({
      kursId: wiersz!.id,
      rodzaj: rodzaj as keyof typeof k.formy,
      liczbaGodzin: liczbaGodzin!,
    }));
    if (!formy.length) continue;
    for (const f of await tx.insert(schema.formaZajec).values(formy).returning()) {
      formaZajecId.set(`${k.kod} ${f.rodzaj}`, f.id);
    }
  }

  const planStudiowId = indeks<number>("plan studiow");
  for (const p of planyStudiow) {
    const [plan] = await tx
      .insert(schema.planStudiow)
      .values({
        kierunekId: kierunekId.get(p.kierunek),
        stopien: p.stopien,
        formaStudiow: p.formaStudiow,
        obowiazujeOd: p.obowiazujeOd,
      })
      .returning();
    planStudiowId.set(p.klucz, plan!.id);
    const etapy = await tx
      .insert(schema.etap)
      .values(Array.from({ length: p.liczbaEtapow }, (_, i) => ({ planStudiowId: plan!.id, numer: i + 1 })))
      .returning();
    const powiazania = etapy.flatMap((e) =>
      (p.kursyEtapow[e.numer] ?? []).map((kod) => ({ etapId: e.id, kursId: kursId.get(kod) })),
    );
    if (powiazania.length) await tx.insert(schema.etapKurs).values(powiazania);
  }

  return { wydzialId, kursId, nazwaKursu, formaZajecId, planStudiowId };
}
