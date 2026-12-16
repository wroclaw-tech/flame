import "server-only";
import { sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { data, dzisiaj, h } from "@/lib/format";
import type { StatusPropozycji } from "@/lib/typy";
import { BladReguly } from "./blad";
import { adresAplikacji, zakolejkuj } from "./poczta";
import { przyjeta, wczytajPropozycje } from "./propozycje";

export type Blokada = { rodzaj: "godziny" | "propozycja" | "zgoda" | "limit"; tekst: string; prowadzacyId?: number };
export type OcenaPlanu = {
  planId: number;
  nazwa: string;
  wydzialId: number;
  semestrId: number;
  semestr: string;
  termin: string;
  poTerminie: boolean;
  zatwierdzony: boolean;
  blokady: Blokada[];
};

const POWOD: Partial<Record<StatusPropozycji, string>> = {
  wyslana: "propozycja czeka na odpowiedź",
  zgloszonoUwagi: "zgłoszono uwagi, które trzeba rozwiązać",
  rozwiazana: "uwagi rozwiązano, ale nie wysłano nowej wersji",
};

export async function ocenPlan(tx: Tx, planId: number, wydzialId: number): Promise<OcenaPlanu> {
  const [plan] = await tx.execute<Omit<OcenaPlanu, "blokady" | "poTerminie"> & { rokId: number }>(sql`
    select pp.id as "planId", i.oznaczenie as nazwa, k.wydzial_id as "wydzialId", pp.semestr_id as "semestrId",
      vs.oznaczenie as semestr, s.termin_przekazania_powierzen::text as termin, s.rok_akademicki_id as "rokId",
      pp.data_zatwierdzenia is not null as zatwierdzony
    from plan_powierzen pp
    join semestr s on s.id = pp.semestr_id
    join v_semestr vs on vs.id = s.id
    join instancja_planu i on i.id = pp.instancja_planu_id
    join plan_studiow ps on ps.id = i.plan_studiow_id
    join kierunek k on k.id = ps.kierunek_id
    where pp.id = ${planId}
  `);
  if (!plan) throw new BladReguly("Ten plan powierzeń już nie istnieje.");
  if (plan.wydzialId !== wydzialId) throw new BladReguly("Możesz zatwierdzać tylko plany swojego wydziału.");

  const blokady: Blokada[] = [];
  const braki = await tx.execute<{ kurs: string; forma: string; wolne: number }>(sql`
    select k.nazwa as kurs, f.rodzaj as forma, z.godziny_nieobsadzone as wolne
    from v_zapotrzebowanie z join forma_zajec f on f.id = z.forma_zajec_id join kurs k on k.id = f.kurs_id
    where z.plan_powierzen_id = ${planId} and z.godziny_nieobsadzone <> 0 order by k.nazwa, f.rodzaj
  `);
  for (const b of braki) blokady.push({ rodzaj: "godziny", tekst: `${b.kurs} (${b.forma}): brakuje ${h(b.wolne)}` });

  const [liczba] = await tx.execute<{ n: number }>(
    sql`select count(*)::int as n from zapotrzebowanie where plan_powierzen_id = ${planId}`,
  );
  if (!liczba!.n) blokady.push({ rodzaj: "godziny", tekst: "Plan nie ma żadnego zapotrzebowania" });

  const osoby = await tx.execute<{ id: number; osoba: string; limit: number | null; razem: number; zgoda: boolean }>(sql`
    select distinct p.id, concat_ws(' ', p.tytul, p.imie, p.nazwisko) as osoba, v.limit_godzin as limit,
      v.godziny_razem as razem, coalesce(v.wymaga_zgody_pisemnej, false) as zgoda
    from powierzenie_zajec pz
    join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
    join prowadzacy p on p.id = pz.prowadzacy_id
    left join v_roczne_rozliczenie_pensum v on v.nauczyciel_akademicki_id = p.id and v.rok_akademicki_id = ${plan.rokId}
    where z.plan_powierzen_id = ${planId} order by osoba
  `);
  const propozycje = new Map(
    (await wczytajPropozycje(tx, plan.semestrId)).filter((p) => p.aktualna).map((p) => [p.prowadzacyId, p]),
  );
  for (const o of osoby) {
    const p = propozycje.get(o.id);
    const dodaj = (rodzaj: Blokada["rodzaj"], tekst: string) =>
      blokady.push({ rodzaj, tekst: `${o.osoba}: ${tekst}`, prowadzacyId: o.id });
    if (!p) dodaj("propozycja", "nie wysłano propozycji");
    else if (!przyjeta(p.status)) dodaj("propozycja", POWOD[p.status] ?? "propozycja nie jest zaakceptowana");
    else if (p.nieaktualna) dodaj("propozycja", "powierzenia zmieniły się po akceptacji, trzeba wysłać nową wersję");
    else if (o.zgoda && !p.odpowiedzi.some((x) => x.rodzaj === "zgoda")) {
      dodaj("zgoda", "obciążenie powyżej progu wymaga pisemnej zgody, milcząca nie wystarcza");
    }
    if (o.limit !== null && o.razem > o.limit) dodaj("limit", `${h(o.razem)} przekracza limit ${h(o.limit)}`);
  }
  const { rokId: _, ...reszta } = plan;
  return { ...reszta, poTerminie: dzisiaj() > plan.termin, blokady };
}

export async function powiadomDzialKsztalcenia(
  tx: Tx,
  wiadomosc: { wydzialId: number; semestrId: number; rodzaj: "zatwierdzeniePlanu" | "dorobienieGrupy"; temat: string; tresc: string },
) {
  const adresaci = await tx.execute<{ email: string }>(sql`
    select adres_email as email from konto_uzytkownika
    where aktywne and adres_email is not null and 'pracownikDzialuKsztalcenia' = any(role)
  `);
  await zakolejkuj(
    tx,
    adresaci.map(({ email }) => ({
      ...wiadomosc,
      tresc: `${wiadomosc.tresc}\n\n${adresAplikacji()}/zatwierdzone`,
      adresat: email,
    })),
  );
}

export const trescZatwierdzenia = (o: OcenaPlanu, przyczyna?: string) =>
  `Dzień dobry,

${data(dzisiaj())} zatwierdzono plan powierzeń ${o.nazwa} (semestr ${o.semestr}). Powierzenia można pobrać w pliku XLSX lub CSV.${przyczyna ? `\n\nPrzyczyna przekazania po terminie: ${przyczyna}` : ""}`;
