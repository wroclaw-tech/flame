import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { kompetencja, powierzenieZajec, roczneRozliczeniePensum, semestr, zapotrzebowanie } from "@/db/schema";
import { h, osoba } from "@/lib/format";
import type { RodzajZajec } from "@/lib/typy";
import { BladReguly } from "./blad";

export type Zmiana = { prowadzacyId: number; godziny: number; bylo?: number };

type Wiersz = {
  id: number;
  planId: number;
  kursId: number;
  kod: string;
  kurs: string;
  forma: RodzajZajec;
  godzinyGrupy: number;
  wydzialId: number;
  rokId: number;
  zatwierdzony: boolean;
  grupy: number;
};

export async function zablokujPozycje(tx: Tx, zapotrzebowanieId: number): Promise<Wiersz> {
  const [plan] = await tx.execute<{ id: number }>(sql`
    select pp.id from plan_powierzen pp join zapotrzebowanie z on z.plan_powierzen_id = pp.id
    where z.id = ${zapotrzebowanieId} for update of pp
  `);
  if (!plan) throw new BladReguly("Ta pozycja planu już nie istnieje.", "konflikt");
  const [w] = await tx.execute<Wiersz>(sql`
    select z.id, pp.id as "planId", k.id as "kursId", k.kod, k.nazwa as kurs, f.rodzaj as forma,
      f.liczba_godzin as "godzinyGrupy", ki.wydzial_id as "wydzialId", s.rok_akademicki_id as "rokId",
      pp.data_zatwierdzenia is not null as zatwierdzony, v.liczba_grup as grupy
    from zapotrzebowanie z
    join v_zapotrzebowanie v on v.id = z.id
    join forma_zajec f on f.id = z.forma_zajec_id
    join kurs k on k.id = f.kurs_id
    join plan_powierzen pp on pp.id = z.plan_powierzen_id
    join semestr s on s.id = pp.semestr_id
    join instancja_planu i on i.id = pp.instancja_planu_id
    join plan_studiow ps on ps.id = i.plan_studiow_id
    join kierunek ki on ki.id = ps.kierunek_id
    where z.id = ${zapotrzebowanieId}
  `);
  return w!;
}

const nazwaOsoby = async (tx: Tx, id: number) => {
  const p = await tx.query.prowadzacy.findFirst({ where: (t, { eq }) => eq(t.id, id) });
  if (!p) throw new BladReguly("Wybierz prowadzącego z listy");
  return osoba(p);
};

export async function sprawdzLimity(tx: Tx, rokId: number, osoby: number[]) {
  if (!osoby.length) return;
  const przekroczone = await tx.execute<{ osoba: string; limit: number }>(sql`
    select concat_ws(' ', p.tytul, p.imie, p.nazwisko) as osoba, v.limit_godzin as limit
    from v_roczne_rozliczenie_pensum v join prowadzacy p on p.id = v.nauczyciel_akademicki_id
    where v.rok_akademicki_id = ${rokId} and v.godziny_razem > v.limit_godzin
      and v.nauczyciel_akademicki_id in ${osoby}
  `);
  const [p] = przekroczone;
  if (p) {
    throw new BladReguly(
      `Powierzenie przekracza maksymalny limit godzin prowadzącego (${p.osoba}, ${p.limit} h). Zmniejsz liczbę godzin lub wybierz innego prowadzącego`,
    );
  }
}

export async function zmienObsade(
  tx: Tx,
  wydzialId: number,
  {
    zapotrzebowanieId,
    zmiany,
    nowaLiczbaGrup,
    dodajKompetencje = false,
    limityPozniej = false,
  }: { zapotrzebowanieId: number; zmiany: Zmiana[]; nowaLiczbaGrup?: number; dodajKompetencje?: boolean; limityPozniej?: boolean },
) {
  const pozycja = await zablokujPozycje(tx, zapotrzebowanieId);
  if (pozycja.wydzialId !== wydzialId) throw new BladReguly("Możesz zmieniać tylko plany swojego wydziału.");

  if (nowaLiczbaGrup && nowaLiczbaGrup !== pozycja.grupy) {
    await tx
      .update(zapotrzebowanie)
      .set({ rzeczywistaLiczbaGrup: nowaLiczbaGrup })
      .where(eq(zapotrzebowanie.id, zapotrzebowanieId));
    pozycja.grupy = nowaLiczbaGrup;
  }

  const osoby = [...new Set(zmiany.map((z) => z.prowadzacyId))].sort((a, b) => a - b);
  if (osoby.length) {
    await tx
      .select({ id: roczneRozliczeniePensum.id })
      .from(roczneRozliczeniePensum)
      .where(
        and(
          eq(roczneRozliczeniePensum.rokAkademickiId, pozycja.rokId),
          inArray(roczneRozliczeniePensum.nauczycielAkademickiId, osoby),
        ),
      )
      .orderBy(roczneRozliczeniePensum.id)
      .for("update");
  }

  const obecne = await tx.select().from(powierzenieZajec).where(eq(powierzenieZajec.zapotrzebowanieId, zapotrzebowanieId));
  const zwiekszone: number[] = [];
  const opisy: string[] = [];
  const wszystkie = pozycja.grupy * pozycja.godzinyGrupy;
  const planowane = new Map<number, number>();
  for (const p of obecne) planowane.set(p.prowadzacyId, (planowane.get(p.prowadzacyId) ?? 0) + p.liczbaGodzin);

  for (const { prowadzacyId, godziny, bylo } of zmiany) {
    const moje = obecne.filter((p) => p.prowadzacyId === prowadzacyId);
    const dotad = moje.reduce((s, p) => s + p.liczbaGodzin, 0);
    if (bylo !== undefined && bylo !== dotad) {
      throw new BladReguly("Ktoś w międzyczasie zmienił tę obsadę. Widok pokazuje już aktualne dane.", "konflikt");
    }
    if (godziny === dotad) continue;
    planowane.set(prowadzacyId, godziny);
    const nazwa = await nazwaOsoby(tx, prowadzacyId);
    opisy.push(godziny === 0 ? `${nazwa}: usunięto ${h(dotad)}` : `${nazwa}: ${h(dotad)} → ${h(godziny)}`);

    if (godziny > 0 && !dotad) {
      const [jest] = await tx
        .select()
        .from(kompetencja)
        .where(and(eq(kompetencja.prowadzacyId, prowadzacyId), eq(kompetencja.kursId, pozycja.kursId)));
      if (!jest && !dodajKompetencje) {
        throw new BladReguly(`${nazwa} nie ma kompetencji do prowadzenia kursu ${pozycja.kurs}.`, "kompetencja");
      }
      if (!jest) await tx.insert(kompetencja).values({ prowadzacyId, kursId: pozycja.kursId });
    }
    if (godziny > dotad) zwiekszone.push(prowadzacyId);

    const [pierwsze, ...reszta] = moje;
    if (reszta.length) await tx.delete(powierzenieZajec).where(inArray(powierzenieZajec.id, reszta.map((r) => r.id)));
    if (godziny === 0) {
      if (pierwsze) await tx.delete(powierzenieZajec).where(eq(powierzenieZajec.id, pierwsze.id));
    } else if (pierwsze) {
      await tx
        .update(powierzenieZajec)
        .set({ liczbaGodzin: godziny, dataModyfikacji: new Date() })
        .where(eq(powierzenieZajec.id, pierwsze.id));
    } else {
      await tx.insert(powierzenieZajec).values({ zapotrzebowanieId, prowadzacyId, liczbaGodzin: godziny });
    }
  }

  const suma = [...planowane.values()].reduce((s, x) => s + x, 0);
  if (suma > wszystkie) {
    const wolne = wszystkie - obecne.reduce((s, p) => s + p.liczbaGodzin, 0);
    throw new BladReguly(
      wolne > 0
        ? `Liczba godzin musi być liczbą całkowitą od 1 do ${wolne}`
        : `Pozycja ma ${h(wszystkie)} i jest w pełni obsadzona. Najpierw zdejmij komuś godziny.`,
    );
  }
  if (pozycja.zatwierdzony && suma !== wszystkie) {
    throw new BladReguly(
      `Plan jest zatwierdzony, więc pozycja musi pozostać w pełni obsadzona (${h(suma)} z ${h(wszystkie)}). Użyj „Zmień obsadę”, aby przekazać godziny w całości.`,
    );
  }
  if (!limityPozniej) await sprawdzLimity(tx, pozycja.rokId, zwiekszone);
  return { pozycja, opisy, zwiekszone, opis: `${pozycja.kurs} (${pozycja.forma}): ${opisy.join("; ")}` };
}

export async function rokSemestru(tx: Tx, semestrId: number) {
  const [s] = await tx.select().from(semestr).where(eq(semestr.id, semestrId));
  if (!s) throw new BladReguly("Nie ma takiego semestru.");
  return s;
}
