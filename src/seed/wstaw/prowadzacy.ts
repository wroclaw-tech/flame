import * as schema from "../../db/schema";
import { normyPensum } from "../data/normy";
import { eksperci, nauczyciele, preferencje } from "../data/prowadzacy";
import { czas, indeks, type Indeks, type Tx } from "./wspolne";

type Klucze = {
  wydzialId: Indeks<number>;
  kursId: Indeks<number>;
  rokId: Indeks<number>;
  semestrId: Indeks<number>;
};

export async function wstawProwadzacych(tx: Tx, { wydzialId, kursId, rokId, semestrId }: Klucze) {
  await tx.insert(schema.normaPensum).values(normyPensum);

  const prowadzacyId = indeks<number>("prowadzacy");
  for (const o of [...nauczyciele, ...eksperci]) {
    const [wiersz] = await tx
      .insert(schema.prowadzacy)
      .values({
        wydzialId: wydzialId.get(o.wydzial),
        tytul: o.tytul,
        imie: o.imie,
        nazwisko: o.nazwisko,
        adresEmail: o.adresEmail,
      })
      .returning();
    prowadzacyId.set(o.adresEmail, wiersz!.id);
    await tx
      .insert(schema.kompetencja)
      .values(o.kompetencje.map((kod) => ({ prowadzacyId: wiersz!.id, kursId: kursId.get(kod) })));
  }

  for (const n of nauczyciele) {
    const id = prowadzacyId.get(n.adresEmail);
    await tx.insert(schema.nauczycielAkademicki).values({ prowadzacyId: id, numerPracownika: n.numerPracownika });
    for (const r of n.rozliczenia) {
      const [rozliczenie] = await tx
        .insert(schema.roczneRozliczeniePensum)
        .values({
          nauczycielAkademickiId: id,
          rokAkademickiId: rokId.get(r.rok),
          grupaPracownicza: r.grupaPracownicza,
          stanowisko: r.stanowisko,
          wymiarEtatu: r.wymiarEtatu,
          zgodaProrektora: r.zgodaProrektora ?? false,
        })
        .returning();
      if (r.znizki?.length) {
        await tx
          .insert(schema.znizkaPensum)
          .values(r.znizki.map((z) => ({ ...z, roczneRozliczeniePensumId: rozliczenie!.id })));
      }
    }
  }

  for (const e of eksperci) {
    await tx
      .insert(schema.ekspertZewnetrzny)
      .values({ prowadzacyId: prowadzacyId.get(e.adresEmail), numerUmowy: e.numerUmowy });
  }

  await tx.insert(schema.preferencjaProwadzacego).values(
    preferencje.map((p) => ({
      prowadzacyId: prowadzacyId.get(p.prowadzacy),
      semestrId: semestrId.get(p.semestr),
      kursId: p.kurs ? kursId.get(p.kurs) : null,
      preferowanaForma: p.preferowanaForma,
      opisDostepnosci: p.opisDostepnosci,
      dataZgloszenia: czas(p.dataZgloszenia),
    })),
  );

  return { prowadzacyId };
}
