"use server";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db, type Tx } from "@/db/client";
import {
  analizaAi,
  analizaAiPozycja,
  odpowiedzProwadzacego,
  pozycjaPropozycji,
  rozwiazanieUwagi,
  uwagaDoPozycji,
  wersjaPropozycji,
} from "@/db/schema";
import { analizujOdpowiedz } from "@/lib/analiza";
import { data, dzisiaj, h, osoba } from "@/lib/format";
import type { RodzajOdpowiedzi, Wynik } from "@/lib/typy";
import { akcja, zdarzenieW } from "../akcja";
import { BladReguly } from "../blad";
import { wyslijOczekujace, zakolejkuj } from "../poczta";
import { nowaWersja, wczytajPropozycje } from "../propozycje";
import { zmienObsade } from "../reguly";
import { oczekujace, przypomnienie, type Oczekujaca } from "../terminy";

const ODP = ["osobaDokonujacaPowierzen" as const];
const terminPrzyszly = z.iso.date("Podaj termin odpowiedzi").refine((t) => t > dzisiaj(), "Termin odpowiedzi musi być późniejszy niż dzisiaj");
const trescUwag = z
  .string()
  .trim()
  .min(10, "Opisz uwagi (10–2000 znaków)")
  .max(2000, "Opisz uwagi (10–2000 znaków)");
const uwagi = z
  .array(z.object({ pozycjaId: z.number().int(), zadanie: z.enum(["rezygnacja", "zmianaLiczbyGodzin", "innaZmiana"]) }))
  .min(1, "Wskaż co najmniej jedną pozycję, której dotyczą uwagi");

async function zwiazaniZWydzialem(tx: Tx, wydzialId: number, semestrId: number, osoby: number[]) {
  const wiersze = await tx.execute<{ id: number }>(sql`
    select p.id from prowadzacy p where p.id in ${osoby} and (p.wydzial_id = ${wydzialId} or exists (
      select 1 from powierzenie_zajec pz
      join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
      join plan_powierzen pp on pp.id = z.plan_powierzen_id and pp.semestr_id = ${semestrId}
      join instancja_planu i on i.id = pp.instancja_planu_id
      join plan_studiow ps on ps.id = i.plan_studiow_id
      join kierunek k on k.id = ps.kierunek_id
      where pz.prowadzacy_id = p.id and k.wydzial_id = ${wydzialId}))
  `);
  if (wiersze.length !== new Set(osoby).size) throw new BladReguly("Wśród adresatów są osoby spoza Twojego wydziału.");
}

export const wyslijPropozycje = akcja(
  z.object({
    semestrId: z.number().int(),
    prowadzacyIds: z.array(z.number().int()).min(1, "Wybierz co najmniej jedną osobę").max(1000),
    termin: terminPrzyszly,
    temat: z.string().trim().min(1, "Podaj temat wiadomości").max(200),
    tresc: z.string().trim().min(1, "Podaj treść wiadomości").max(10000),
    informacja: z.string().trim().max(2000).optional(),
  }),
  ODP,
  async ({ prowadzacyIds, ...dane }, { tx, wydzialId, zapisz }) => {
    await zwiazaniZWydzialem(tx, wydzialId, dane.semestrId, prowadzacyIds);
    const zUwagami = (
      await tx
        .select({ id: wersjaPropozycji.prowadzacyId })
        .from(wersjaPropozycji)
        .where(
          and(
            eq(wersjaPropozycji.semestrId, dane.semestrId),
            eq(wersjaPropozycji.status, "zgloszonoUwagi"),
            inArray(wersjaPropozycji.prowadzacyId, prowadzacyIds),
          ),
        )
    ).map((x) => x.id);
    let wyslane = 0;
    for (const prowadzacyId of [...new Set(prowadzacyIds)].sort((a, b) => a - b)) {
      if (zUwagami.includes(prowadzacyId)) continue;
      if (await nowaWersja(tx, { ...dane, prowadzacyId, wydzialId })) wyslane++;
    }
    if (!wyslane) throw new BladReguly("Żadna z wybranych osób nie ma powierzeń albo czeka na rozwiązanie uwag.");
    await zapisz("Wysłanie propozycji", `Wysłano ${wyslane}, termin odpowiedzi ${data(dane.termin)}`);
    const pominiete = prowadzacyIds.length - wyslane;
    return { komunikat: `Wysłane propozycje: ${wyslane}${pominiete ? `, pominięte: ${pominiete}` : ""}` };
  },
);

export const przypomnij = akcja(
  z.object({ wersje: z.array(z.number().int()).min(1).max(1000) }),
  ODP,
  async ({ wersje }, { tx, wydzialId, zapisz }) => {
    const lista = await tx.execute<Oczekujaca>(
      sql`${oczekujace} and w.id in ${wersje} and w.termin_odpowiedzi >= ${dzisiaj()}::date`,
    );
    if (!lista.length) throw new BladReguly("Żadna z wybranych propozycji nie czeka już na odpowiedź.");
    await zwiazaniZWydzialem(tx, wydzialId, lista[0]!.semestrId, lista.map((p) => p.prowadzacyId));
    await zakolejkuj(
      tx,
      lista.map((p) => ({
        wydzialId,
        prowadzacyId: p.prowadzacyId,
        semestrId: p.semestrId,
        wersjaPropozycjiId: p.id,
        rodzaj: "przypomnienie" as const,
        adresat: p.email,
        ...przypomnienie(p),
      })),
    );
    await tx.update(wersjaPropozycji).set({ dataPrzypomnienia: new Date() }).where(inArray(wersjaPropozycji.id, lista.map((p) => p.id)));
    await zapisz("Przypomnienie", lista.map((p) => p.osoba).join(", "));
    return { komunikat: `Wysłane przypomnienia: ${lista.length}` };
  },
);

type Tresc = {
  rodzaj: RodzajOdpowiedzi;
  kanal: "formularz" | "email";
  tresc?: string;
  zgoda: boolean;
  uwagi: { pozycjaId: number; zadanie: "rezygnacja" | "zmianaLiczbyGodzin" | "innaZmiana" }[];
};

async function zapiszOdpowiedz(tx: Tx, gdzie: { token: string } | { id: number }, odpowiedz: Tresc) {
  const [wersja] = await tx
    .select()
    .from(wersjaPropozycji)
    .where("token" in gdzie ? eq(wersjaPropozycji.token, gdzie.token) : eq(wersjaPropozycji.id, gdzie.id))
    .for("update");
  if (!wersja) throw new BladReguly("Nie ma takiej propozycji.");
  const [najnowsza] = await tx
    .select({ id: wersjaPropozycji.id })
    .from(wersjaPropozycji)
    .where(and(eq(wersjaPropozycji.prowadzacyId, wersja.prowadzacyId), eq(wersjaPropozycji.semestrId, wersja.semestrId)))
    .orderBy(desc(wersjaPropozycji.numer))
    .limit(1);
  if (najnowsza!.id !== wersja.id) throw new BladReguly("Istnieje nowsza wersja propozycji");
  if (wersja.status !== "wyslana") throw new BladReguly("Na tę propozycję udzielono już odpowiedzi.");
  if (odpowiedz.kanal === "formularz" && wersja.terminOdpowiedzi < dzisiaj()) {
    throw new BladReguly(`Termin odpowiedzi upłynął ${data(wersja.terminOdpowiedzi)}.`);
  }
  const akceptacja = odpowiedz.rodzaj === "zgoda";
  const [wymog] = await tx.execute<{ zgoda: boolean; prog: number | null }>(sql`
    select v.wymaga_zgody_pisemnej as zgoda, g.prog_zgody_pisemnej as prog
    from v_wersja_propozycji v
    join semestr s on s.id = v.semestr_id
    left join roczne_rozliczenie_pensum r on r.nauczyciel_akademicki_id = v.prowadzacy_id and r.rok_akademicki_id = s.rok_akademicki_id
    left join norma_pensum n on n.id = r.norma_pensum_id
    left join grupa_pracownicza g on g.id = n.grupa_pracownicza_id
    where v.id = ${wersja.id}
  `);
  if (akceptacja && wymog!.zgoda && !odpowiedz.zgoda) {
    throw new BladReguly(`Aby zaakceptować propozycję, potwierdź zgodę na obciążenie powyżej ${wymog!.prog}% pensum`);
  }
  const pozycje = await tx.select().from(pozycjaPropozycji).where(eq(pozycjaPropozycji.wersjaPropozycjiId, wersja.id));
  if (odpowiedz.uwagi.some((u) => !pozycje.some((p) => p.id === u.pozycjaId))) {
    throw new BladReguly("Wskazana pozycja nie należy do tej propozycji.");
  }

  const [zapisana] = await tx
    .insert(odpowiedzProwadzacego)
    .values({
      wersjaPropozycjiId: wersja.id,
      dataOtrzymania: new Date(),
      kanal: odpowiedz.kanal,
      rodzaj: odpowiedz.rodzaj,
      tresc: odpowiedz.tresc || null,
      zgodaNaPrzekroczenie: akceptacja && odpowiedz.zgoda,
    })
    .returning();
  if (odpowiedz.uwagi.length) {
    await tx.insert(uwagaDoPozycji).values(
      odpowiedz.uwagi.map((u) => ({
        odpowiedzProwadzacegoId: zapisana!.id,
        pozycjaPropozycjiId: u.pozycjaId,
        zadanie: u.zadanie,
      })),
    );
  }
  if (!akceptacja && odpowiedz.tresc) {
    const a = analizujOdpowiedz(
      odpowiedz.tresc,
      pozycje.map((p) => ({ id: p.id, powierzenieId: null, kod: p.kodKursu, kurs: p.nazwaKursu, forma: p.forma, godziny: p.liczbaGodzin })),
    );
    const [analiza] = await tx
      .insert(analizaAi)
      .values({
        odpowiedzProwadzacegoId: zapisana!.id,
        rozpoznanyRodzaj: a.rodzaj,
        pewnosc: String(a.pewnosc),
        wymagaWeryfikacji: a.wymagaWeryfikacji,
      })
      .returning();
    if (a.pozycje.length) {
      await tx.insert(analizaAiPozycja).values(a.pozycje.map((id) => ({ analizaAiId: analiza!.id, pozycjaPropozycjiId: id })));
    }
  }
  await tx
    .update(wersjaPropozycji)
    .set({ status: akceptacja ? "zaakceptowana" : "zgloszonoUwagi", dataAkceptacji: akceptacja ? dzisiaj() : null })
    .where(eq(wersjaPropozycji.id, wersja.id));

  const p = (await tx.query.prowadzacy.findFirst({ where: (t, { eq }) => eq(t.id, wersja.prowadzacyId) }))!;
  const [s] = await tx.execute<{ oznaczenie: string }>(sql`select oznaczenie from v_semestr where id = ${wersja.semestrId}`);
  await zakolejkuj(tx, [
    {
      wydzialId: p.wydzialId,
      prowadzacyId: p.id,
      semestrId: wersja.semestrId,
      wersjaPropozycjiId: wersja.id,
      rodzaj: "potwierdzenieOdpowiedzi",
      adresat: p.adresEmail,
      temat: `Potwierdzenie odpowiedzi – semestr ${s!.oznaczenie}`,
      tresc: `Dzień dobry,\n\nzapisaliśmy odpowiedź na propozycję powierzenia zajęć w semestrze ${s!.oznaczenie} (wersja ${wersja.numer}): ${
        akceptacja ? `akceptacja${odpowiedz.zgoda ? " ze zgodą na obciążenie powyżej progu" : ""}` : "zgłoszono uwagi"
      }.${odpowiedz.tresc ? `\n\n„${odpowiedz.tresc}”` : ""}`,
    },
  ]);
  return { prowadzacy: p, akceptacja, numer: wersja.numer };
}

const schematOdpowiedzi = z.discriminatedUnion("rodzaj", [
  z.object({ token: z.uuid(), rodzaj: z.literal("zgoda"), zgoda: z.boolean() }),
  z.object({ token: z.uuid(), rodzaj: z.literal("uwagi"), uwagi, tresc: trescUwag }),
]);

export async function odpowiedzNaPropozycje(wejscie: z.input<typeof schematOdpowiedzi>): Promise<Wynik> {
  const dane = schematOdpowiedzi.safeParse(wejscie);
  if (!dane.success) return { ok: false, blad: dane.error.issues[0]?.message ?? "Nieprawidłowe dane." };
  const d = dane.data;
  try {
    await db.transaction(async (tx) => {
      const wynik = await zapiszOdpowiedz(
        tx,
        { token: d.token },
        d.rodzaj === "zgoda"
          ? { rodzaj: "zgoda", kanal: "formularz", zgoda: d.zgoda, uwagi: [] }
          : {
              rodzaj: d.uwagi.every((u) => u.zadanie === "rezygnacja") ? "odmowa" : "prosbaOZmiane",
              kanal: "formularz",
              zgoda: false,
              uwagi: d.uwagi,
              tresc: d.tresc,
            },
      );
      await zdarzenieW(tx, osoba(wynik.prowadzacy), wynik.prowadzacy.wydzialId)(
        "Odpowiedź na propozycję",
        `Wersja ${wynik.numer}: ${wynik.akceptacja ? "akceptacja" : "uwagi"}`,
      );
    });
  } catch (blad) {
    if (blad instanceof BladReguly) return { ok: false, blad: blad.message };
    console.error(blad);
    return { ok: false, blad: "Nie udało się zapisać odpowiedzi. Spróbuj ponownie." };
  }
  updateTag("dane");
  after(wyslijOczekujace);
  return { ok: true, dane: undefined, komunikat: "Odpowiedź została zapisana" };
}

export const zarejestrujOdpowiedz = akcja(
  z.object({
    wersjaId: z.number().int(),
    rodzaj: z.enum(["zgoda", "odmowa", "prosbaOZmiane"]),
    tresc: trescUwag,
    zgoda: z.boolean(),
    uwagi: z.array(z.object({ pozycjaId: z.number().int(), zadanie: z.enum(["rezygnacja", "zmianaLiczbyGodzin", "innaZmiana"]) })),
  }),
  ODP,
  async ({ wersjaId, ...dane }, { tx, wydzialId, zapisz }) => {
    if (dane.rodzaj !== "zgoda" && !dane.uwagi.length) {
      throw new BladReguly("Wskaż co najmniej jedną pozycję, której dotyczą uwagi");
    }
    const wynik = await zapiszOdpowiedz(tx, { id: wersjaId }, { ...dane, kanal: "email" });
    if (wynik.prowadzacy.wydzialId !== wydzialId) throw new BladReguly("To propozycja innego wydziału.");
    await zapisz("Odpowiedź z e-maila", `${osoba(wynik.prowadzacy)}: ${wynik.akceptacja ? "akceptacja" : "uwagi"}`);
    return { komunikat: "Odpowiedź została zapisana" };
  },
);

export const rozwiazUwagi = akcja(
  z
    .object({
      odpowiedzId: z.number().int(),
      sposob: z.enum(["zmianaPowierzen", "odrzucenie"]),
      uzasadnienie: z.string().trim().max(2000),
      termin: terminPrzyszly,
      zmiany: z
        .array(
          z.object({
            zapotrzebowanieId: z.number().int(),
            zmiany: z.array(z.object({ prowadzacyId: z.number().int(), godziny: z.number().int().min(0) })).min(1),
          }),
        )
        .max(50),
    })
    .refine((d) => d.sposob === "zmianaPowierzen" || d.uzasadnienie.length >= 10, "Uzasadnij odrzucenie uwag (co najmniej 10 znaków)"),
  ODP,
  async ({ odpowiedzId, sposob, uzasadnienie, termin, zmiany }, { tx, wydzialId, zapisz }) => {
    const [wiersz] = await tx
      .select({ wersja: wersjaPropozycji })
      .from(odpowiedzProwadzacego)
      .innerJoin(wersjaPropozycji, eq(wersjaPropozycji.id, odpowiedzProwadzacego.wersjaPropozycjiId))
      .where(eq(odpowiedzProwadzacego.id, odpowiedzId))
      .for("update");
    if (!wiersz) throw new BladReguly("Te uwagi już nie istnieją.");
    const { wersja } = wiersz;
    if (wersja.status !== "zgloszonoUwagi") throw new BladReguly("Te uwagi zostały już rozwiązane.", "konflikt");
    await zwiazaniZWydzialem(tx, wydzialId, wersja.semestrId, [wersja.prowadzacyId]);

    const opisy: string[] = [];
    if (sposob === "zmianaPowierzen") {
      for (const z of zmiany) opisy.push((await zmienObsade(tx, wydzialId, { ...z, dodajKompetencje: false })).opis);
      const propozycja = (await wczytajPropozycje(tx, wersja.semestrId, wersja.prowadzacyId)).find((p) => p.aktualna);
      const zostalo = await tx.execute(sql`
        select 1 from powierzenie_zajec pz join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
        join plan_powierzen pp on pp.id = z.plan_powierzen_id and pp.semestr_id = ${wersja.semestrId}
        where pz.prowadzacy_id = ${wersja.prowadzacyId} limit 1
      `);
      if (!propozycja?.nieaktualna && zostalo.length) {
        throw new BladReguly("Powierzenia tej osoby się nie zmieniły. Zmień obsadę albo odrzuć uwagi z uzasadnieniem.");
      }
    }
    await tx.update(wersjaPropozycji).set({ status: "rozwiazana" }).where(eq(wersjaPropozycji.id, wersja.id));
    const nowa = await nowaWersja(tx, {
      prowadzacyId: wersja.prowadzacyId,
      semestrId: wersja.semestrId,
      termin,
      wydzialId,
      informacja: uzasadnienie,
      temat: "Odpowiedź na uwagi – propozycja powierzenia zajęć, semestr {semestr}",
      tresc: `Dzień dobry,

${sposob === "zmianaPowierzen" ? "uwzględniliśmy zgłoszone uwagi i zmieniliśmy powierzenia" : "nie możemy uwzględnić zgłoszonych uwag"}.${uzasadnienie ? `\n\nUzasadnienie: ${uzasadnienie}` : ""}

Aktualna propozycja na semestr {semestr}:

{pozycje}

Razem: {godziny}

Prosimy o odpowiedź do {termin}: {link}`,
    });
    const p = (await tx.query.prowadzacy.findFirst({ where: (t, { eq }) => eq(t.id, wersja.prowadzacyId) }))!;
    if (!nowa) {
      await zakolejkuj(tx, [
        {
          wydzialId,
          prowadzacyId: p.id,
          semestrId: wersja.semestrId,
          wersjaPropozycjiId: wersja.id,
          rodzaj: "rozwiazanieUwagi",
          adresat: p.adresEmail,
          temat: "Odpowiedź na uwagi do propozycji powierzenia zajęć",
          tresc: `Dzień dobry,\n\nuwzględniliśmy zgłoszone uwagi. W tym semestrze nie mają Państwo powierzonych zajęć.${uzasadnienie ? `\n\n${uzasadnienie}` : ""}`,
        },
      ]);
    }
    await tx.insert(rozwiazanieUwagi).values({
      odpowiedzProwadzacegoId: odpowiedzId,
      dataRozwiazania: new Date(),
      sposob,
      uzasadnienie: uzasadnienie || null,
      wersjaPropozycjiId: nowa?.wersja.id,
    });
    await tx.update(analizaAi).set({ zweryfikowana: true }).where(eq(analizaAi.odpowiedzProwadzacegoId, odpowiedzId));
    await zapisz(
      "Rozwiązanie uwag",
      `${osoba(p)}: ${sposob === "odrzucenie" ? "odrzucono" : "zmieniono powierzenia"}. ${opisy.join(" | ") || uzasadnienie}`,
    );
    return { komunikat: nowa ? `Uwagi rozwiązane, wysłano wersję ${nowa.wersja.numer}` : "Uwagi zostały rozwiązane" };
  },
);

export const wyslijKarty = akcja(
  z.object({
    semestrId: z.number().int(),
    prowadzacyIds: z.array(z.number().int()).min(1, "Wybierz co najmniej jedną osobę").max(1000),
    temat: z.string().trim().min(1, "Podaj temat wiadomości").max(200),
    tresc: z.string().trim().min(1, "Podaj treść wiadomości").max(10000),
  }),
  ODP,
  async ({ semestrId, prowadzacyIds, temat, tresc }, { tx, wydzialId, zapisz }) => {
    await zwiazaniZWydzialem(tx, wydzialId, semestrId, prowadzacyIds);
    const osoby = await tx.execute<{ id: number; email: string; osoba: string; godziny: number; semestr: string }>(sql`
      select p.id, p.adres_email as email, concat_ws(' ', p.tytul, p.imie, p.nazwisko) as osoba,
        sum(pz.liczba_godzin)::int as godziny, max(vs.oznaczenie) as semestr
      from prowadzacy p
      join powierzenie_zajec pz on pz.prowadzacy_id = p.id
      join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
      join plan_powierzen pp on pp.id = z.plan_powierzen_id and pp.semestr_id = ${semestrId}
      join v_semestr vs on vs.id = pp.semestr_id
      where p.id in ${prowadzacyIds} group by p.id
    `);
    if (!osoby.length) throw new BladReguly("Wybrane osoby nie mają powierzeń w tym semestrze.");
    const pola = (tekst: string, o: (typeof osoby)[number]) =>
      tekst.replaceAll("{prowadzacy}", o.osoba).replaceAll("{semestr}", o.semestr).replaceAll("{godziny}", h(o.godziny));
    await zakolejkuj(
      tx,
      osoby.map((o) => ({
        wydzialId,
        prowadzacyId: o.id,
        semestrId,
        rodzaj: "kartaPowierzen" as const,
        adresat: o.email,
        temat: pola(temat, o),
        tresc: pola(tresc, o),
      })),
    );
    await zapisz("Wysłanie kart", `Karty powierzeń: ${osoby.length}`);
    return { komunikat: `Wiadomości z kartą powierzeń: ${osoby.length}` };
  },
);
