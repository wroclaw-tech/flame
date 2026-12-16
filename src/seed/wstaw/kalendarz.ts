import * as schema from "../../db/schema";
import type { Dane } from "../dane";
import { indeks, type Tx } from "./wspolne";

export async function wstawKalendarz(tx: Tx, { lataAkademickie }: Dane) {
  const rokId = indeks<number>("rok akademicki");
  const semestrId = indeks<number>("semestr");
  for (const r of lataAkademickie) {
    const [rok] = await tx
      .insert(schema.rokAkademicki)
      .values({ oznaczenie: r.oznaczenie, dataRozpoczecia: r.dataRozpoczecia })
      .returning();
    rokId.set(r.oznaczenie, rok!.id);
    const semestry = await tx
      .insert(schema.semestr)
      .values(r.semestry.map((s) => ({ ...s, rokAkademickiId: rok!.id })))
      .returning();
    for (const s of semestry) semestrId.set(`${r.oznaczenie}-${s.rodzaj === "zimowy" ? "Z" : "L"}`, s.id);
  }
  return { rokId, semestrId };
}
