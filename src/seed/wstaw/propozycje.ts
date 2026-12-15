import * as schema from "../../db/schema";
import { propozycje, type Odpowiedz } from "../data/propozycje";
import { kluczPowierzenia } from "./powierzenia";
import { czas, indeks, type Indeks, type Tx } from "./wspolne";

type Klucze = {
  prowadzacyId: Indeks<number>;
  semestrId: Indeks<number>;
  nazwaKursu: Indeks<string>;
  powierzenieId: Indeks<number>;
};

export async function wstawPropozycje(tx: Tx, { prowadzacyId, semestrId, nazwaKursu, powierzenieId }: Klucze) {
  for (const prop of propozycje) {
    const [propozycja] = await tx
      .insert(schema.propozycjaPrzydzialu)
      .values({ prowadzacyId: prowadzacyId.get(prop.prowadzacy), semestrId: semestrId.get(prop.semestr) })
      .returning();
    const wersjaId = indeks<number>(`wersja propozycji ${prop.prowadzacy} ${prop.semestr}`);
    const rozwiazania: { odpowiedzId: number; rozwiazanie: NonNullable<Odpowiedz["rozwiazanie"]> }[] = [];

    for (const w of prop.wersje) {
      const [wersja] = await tx
        .insert(schema.wersjaPropozycji)
        .values({
          propozycjaPrzydzialuId: propozycja!.id,
          numer: w.numer,
          dataWyslania: czas(w.dataWyslania),
          terminOdpowiedzi: w.terminOdpowiedzi,
          status: w.status,
          dataAkceptacji: w.status === "zaakceptowanaMilczaco" ? w.terminOdpowiedzi : w.dataAkceptacji,
          dodatkowaInformacja: w.dodatkowaInformacja,
        })
        .returning();
      wersjaId.set(String(w.numer), wersja!.id);

      const pozycjaId = indeks<number>(`pozycja wersji ${w.numer} ${prop.prowadzacy} ${prop.semestr}`);
      for (const poz of w.pozycje) {
        const [pozycja] = await tx
          .insert(schema.pozycjaPropozycji)
          .values({
            wersjaPropozycjiId: wersja!.id,
            powierzenieZajecId: poz.bezPowierzenia
              ? null
              : powierzenieId.get(kluczPowierzenia(poz.plan, poz.kurs, poz.forma, prop.prowadzacy)),
            kodKursu: poz.kurs,
            nazwaKursu: nazwaKursu.get(poz.kurs),
            forma: poz.forma,
            liczbaGodzin: poz.liczbaGodzin,
          })
          .returning();
        pozycjaId.set(`${poz.kurs} ${poz.forma}`, pozycja!.id);
      }

      for (const o of w.odpowiedzi ?? []) {
        const [odpowiedz] = await tx
          .insert(schema.odpowiedzProwadzacego)
          .values({
            wersjaPropozycjiId: wersja!.id,
            dataOtrzymania: czas(o.dataOtrzymania),
            kanal: o.kanal,
            rodzaj: o.rodzaj,
            tresc: o.tresc,
            zgodaNaPrzekroczenie: o.zgodaNaPrzekroczenie ?? false,
          })
          .returning();
        if (o.uwagi?.length) {
          await tx.insert(schema.uwagaDoPozycji).values(
            o.uwagi.map((u) => ({
              odpowiedzProwadzacegoId: odpowiedz!.id,
              pozycjaPropozycjiId: pozycjaId.get(`${u.kurs} ${u.forma}`),
              zadanie: u.zadanie,
            })),
          );
        }
        if (o.analizaAi) {
          const { pozycje, ...analiza } = o.analizaAi;
          const [wiersz] = await tx
            .insert(schema.analizaAi)
            .values({ ...analiza, odpowiedzProwadzacegoId: odpowiedz!.id })
            .returning();
          if (pozycje.length) {
            await tx.insert(schema.analizaAiPozycja).values(
              pozycje.map((p) => ({
                analizaAiId: wiersz!.id,
                pozycjaPropozycjiId: pozycjaId.get(`${p.kurs} ${p.forma}`),
              })),
            );
          }
        }
        if (o.rozwiazanie) rozwiazania.push({ odpowiedzId: odpowiedz!.id, rozwiazanie: o.rozwiazanie });
      }
    }

    for (const { odpowiedzId, rozwiazanie } of rozwiazania) {
      await tx.insert(schema.rozwiazanieUwagi).values({
        odpowiedzProwadzacegoId: odpowiedzId,
        dataRozwiazania: czas(rozwiazanie.dataRozwiazania),
        sposob: rozwiazanie.sposob,
        uzasadnienie: rozwiazanie.uzasadnienie,
        wersjaPropozycjiId: rozwiazanie.nowaWersja ? wersjaId.get(String(rozwiazanie.nowaWersja)) : null,
      });
    }
  }
}
