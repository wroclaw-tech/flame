import * as schema from "../../db/schema";
import { instancjePlanu, kluczPlanu, planyPowierzen } from "../data/powierzenia";
import { czas, indeks, type Indeks, type Tx } from "./wspolne";

type Klucze = {
  planStudiowId: Indeks<number>;
  semestrId: Indeks<number>;
  formaZajecId: Indeks<number>;
  prowadzacyId: Indeks<number>;
};

export const kluczPowierzenia = (plan: string, kurs: string, forma: string, prowadzacy: string) =>
  `${plan} ${kurs} ${forma} ${prowadzacy}`;

export async function wstawPowierzenia(tx: Tx, { planStudiowId, semestrId, formaZajecId, prowadzacyId }: Klucze) {
  const instancjaId = indeks<number>("instancja planu");
  for (const i of instancjePlanu) {
    const [wiersz] = await tx
      .insert(schema.instancjaPlanu)
      .values({
        planStudiowId: planStudiowId.get(i.planStudiow),
        semestrRozpoczeciaId: semestrId.get(i.semestrRozpoczecia),
        oznaczenie: i.oznaczenie,
      })
      .returning();
    instancjaId.set(i.oznaczenie, wiersz!.id);
  }

  const powierzenieId = indeks<number>("powierzenie zajec");
  for (const p of planyPowierzen) {
    const klucz = kluczPlanu(p.instancja, p.semestr);
    const [plan] = await tx
      .insert(schema.planPowierzen)
      .values({
        instancjaPlanuId: instancjaId.get(p.instancja),
        semestrId: semestrId.get(p.semestr),
        dataZatwierdzenia: p.dataZatwierdzenia,
        dataPrzekazania: p.dataPrzekazania,
        przyczynaOpoznienia: p.przyczynaOpoznienia,
      })
      .returning();
    for (const z of p.zapotrzebowania) {
      const [zapotrzebowanie] = await tx
        .insert(schema.zapotrzebowanie)
        .values({
          planPowierzenId: plan!.id,
          formaZajecId: formaZajecId.get(`${z.kurs} ${z.forma}`),
          liczbaStudentow: z.liczbaStudentow,
          rzeczywistaLiczbaGrup: z.rzeczywistaLiczbaGrup,
        })
        .returning();
      for (const pw of z.powierzenia) {
        const [wiersz] = await tx
          .insert(schema.powierzenieZajec)
          .values({
            zapotrzebowanieId: zapotrzebowanie!.id,
            prowadzacyId: prowadzacyId.get(pw.prowadzacy),
            liczbaGodzin: pw.liczbaGodzin,
            poZatwierdzeniu: pw.poZatwierdzeniu ?? false,
            dataModyfikacji: czas(pw.dataModyfikacji ?? p.dataModyfikacji),
          })
          .returning();
        powierzenieId.set(kluczPowierzenia(klucz, z.kurs, z.forma, pw.prowadzacy), wiersz!.id);
      }
      if (z.zgloszenia?.length) {
        await tx.insert(schema.zgloszenieDorobieniaGrupy).values(
          z.zgloszenia.map((zg) => ({
            ...zg,
            zapotrzebowanieId: zapotrzebowanie!.id,
            dataZgloszenia: czas(zg.dataZgloszenia),
          })),
        );
      }
    }
  }

  return { powierzenieId };
}
