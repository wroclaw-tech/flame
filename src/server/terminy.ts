import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { data, h } from "@/lib/format";
import { zdarzenieW } from "./akcja";
import { linkPropozycji, zakolejkuj, wyslijOczekujace } from "./poczta";

const DNI_PRZED_TERMINEM = 2;

export const przypomnienie = (p: { semestr: string; termin: string; token: string; zgoda: boolean; godziny: number }) => ({
  temat: `Przypomnienie: propozycja powierzenia zajęć – semestr ${p.semestr}`,
  tresc: `Dzień dobry,

czekamy na odpowiedź na propozycję powierzenia zajęć w semestrze ${p.semestr} (${h(p.godziny)}). Termin: ${data(p.termin)}.

${linkPropozycji(p.token)}

${p.zgoda ? "Obciążenie przekracza próg, powyżej którego potrzebna jest pisemna zgoda, dlatego brak odpowiedzi nie oznacza akceptacji." : "Brak odpowiedzi w terminie oznacza zgodę."}`,
});

export const oczekujace = sql`
  select w.id, w.prowadzacy_id as "prowadzacyId", w.semestr_id as "semestrId", w.token::text as token,
    w.termin_odpowiedzi::text as termin, p.adres_email as email, p.wydzial_id as "wydzialId",
    concat_ws(' ', p.tytul, p.imie, p.nazwisko) as osoba, s.oznaczenie as semestr, v.wymaga_zgody_pisemnej as zgoda,
    (select coalesce(sum(x.liczba_godzin), 0) from pozycja_propozycji x where x.wersja_propozycji_id = w.id)::int as godziny
  from wersja_propozycji w
  join v_wersja_propozycji v on v.id = w.id and v.aktualna
  join v_semestr s on s.id = w.semestr_id
  join prowadzacy p on p.id = w.prowadzacy_id
  where w.status = 'wyslana'
`;

export type Oczekujaca = {
  id: number;
  prowadzacyId: number;
  semestrId: number;
  token: string;
  termin: string;
  email: string;
  wydzialId: number;
  osoba: string;
  semestr: string;
  zgoda: boolean;
  godziny: number;
};

export async function wykonajZadaniaTerminowe() {
  const wynik = await db.transaction(async (tx) => {
    const [blokada] = await tx.execute<{ ok: boolean }>(sql`select pg_try_advisory_xact_lock(728193) as ok`);
    if (!blokada!.ok) return null;
    const dzis = sql`(now() at time zone 'Europe/Warsaw')::date`;

    const przyjete = await tx.execute<{ osoba: string; wydzial: number; numer: number }>(sql`
      update wersja_propozycji w
      set status = 'zaakceptowanaMilczaco', data_akceptacji = w.termin_odpowiedzi
      from v_wersja_propozycji v, prowadzacy p
      where v.id = w.id and v.aktualna and p.id = w.prowadzacy_id and w.status = 'wyslana'
        and w.termin_odpowiedzi < ${dzis} and not v.wymaga_zgody_pisemnej
        and not exists (select 1 from odpowiedz_prowadzacego o where o.wersja_propozycji_id = w.id)
      returning concat_ws(' ', p.tytul, p.imie, p.nazwisko) as osoba, p.wydzial_id as wydzial, w.numer
    `);
    for (const p of przyjete) {
      await zdarzenieW(tx, "FLAME", p.wydzial)(
        "Milcząca zgoda",
        `${p.osoba}: upłynął termin odpowiedzi na wersję ${p.numer}`,
      );
    }

    const doPrzypomnienia = await tx.execute<Oczekujaca>(sql`
      ${oczekujace} and w.data_przypomnienia is null
        and w.termin_odpowiedzi between ${dzis} and ${dzis} + ${DNI_PRZED_TERMINEM}::int
        and w.data_wyslania < now() - interval '1 day'
    `);
    if (doPrzypomnienia.length) {
      await zakolejkuj(
        tx,
        doPrzypomnienia.map((p) => ({
          wydzialId: p.wydzialId,
          prowadzacyId: p.prowadzacyId,
          semestrId: p.semestrId,
          wersjaPropozycjiId: p.id,
          rodzaj: "przypomnienie" as const,
          adresat: p.email,
          ...przypomnienie(p),
        })),
      );
      await tx.execute(sql`
        update wersja_propozycji set data_przypomnienia = now() where id in ${doPrzypomnienia.map((p) => p.id)}
      `);
    }
    return { milczacaZgoda: przyjete.length, przypomnienia: doPrzypomnienia.length };
  });
  await wyslijOczekujace();
  return wynik ?? { milczacaZgoda: 0, przypomnienia: 0 };
}
