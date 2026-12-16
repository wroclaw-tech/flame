import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, type Tx } from "@/db/client";
import { pozycjaPropozycji, wersjaPropozycji } from "@/db/schema";
import { data, dzisiaj, h, osoba } from "@/lib/format";
import type {
  PozycjaPropozycji,
  Propozycja,
  RodzajOdpowiedzi,
  RodzajZajec,
  StatusPropozycji,
  ZadanieZmiany,
} from "@/lib/typy";
import { BladReguly } from "./blad";
import { linkPropozycji, zakolejkuj } from "./poczta";

export type Odpowiedz = {
  id: number;
  wersjaId: number;
  data: string;
  kanal: "formularz" | "email";
  rodzaj: RodzajOdpowiedzi | null;
  tresc: string | null;
  zgoda: boolean;
  uwagi: { pozycjaId: number; zadanie: ZadanieZmiany }[];
  analiza: {
    id: number;
    rodzaj: RodzajOdpowiedzi;
    pewnosc: number;
    wymagaWeryfikacji: boolean;
    zweryfikowana: boolean;
    pozycje: number[];
  } | null;
  rozwiazanie: { data: string; sposob: "zmianaPowierzen" | "odrzucenie"; uzasadnienie: string | null } | null;
};

export type PelnaPropozycja = Propozycja & {
  informacja: string | null;
  pozycje: PozycjaPropozycji[];
  odpowiedzi: Odpowiedz[];
  nieaktualna: boolean;
};

const zapytanieBiezacych = (semestrId: number, prowadzacyId?: number) => sql`
  select pz.prowadzacy_id as "prowadzacyId", pz.id as "powierzenieId", k.kod, k.nazwa as kurs, f.rodzaj as forma,
    pz.liczba_godzin as godziny, ki.skrot as kierunek, ki.wydzial_id as "wydzialId"
  from powierzenie_zajec pz
  join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
  join plan_powierzen pp on pp.id = z.plan_powierzen_id
  join forma_zajec f on f.id = z.forma_zajec_id
  join kurs k on k.id = f.kurs_id
  join instancja_planu i on i.id = pp.instancja_planu_id
  join plan_studiow ps on ps.id = i.plan_studiow_id
  join kierunek ki on ki.id = ps.kierunek_id
  where pp.semestr_id = ${semestrId} ${prowadzacyId ? sql`and pz.prowadzacy_id = ${prowadzacyId}` : sql``}
  order by k.nazwa, f.rodzaj, pz.id
`;

type Biezace = {
  prowadzacyId: number;
  powierzenieId: number;
  kod: string;
  kurs: string;
  forma: RodzajZajec;
  godziny: number;
  kierunek: string;
  wydzialId: number;
};

export const biezacePowierzenia = (baza: Tx | typeof db, semestrId: number, prowadzacyId?: number) =>
  baza.execute<Biezace>(zapytanieBiezacych(semestrId, prowadzacyId));

type Skladnik = { kod: string; forma: string; godziny: number };
const odcisk = (pozycje: readonly Skladnik[]) => {
  const suma = new Map<string, number>();
  for (const p of pozycje) suma.set(`${p.kod} ${p.forma}`, (suma.get(`${p.kod} ${p.forma}`) ?? 0) + p.godziny);
  return [...suma].map(([k, g]) => `${k}=${g}`).sort().join("|");
};
export const rozniSie = (a: readonly Skladnik[], b: readonly Skladnik[]) => odcisk(a) !== odcisk(b);

export async function pobierzPropozycje(semestrId: number): Promise<PelnaPropozycja[]> {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  return wczytajPropozycje(db, semestrId);
}

export async function wczytajPropozycje(baza: Tx | typeof db, semestrId: number, prowadzacyId?: number) {
  const [wersje, biezace] = await Promise.all([
    baza.query.wersjaPropozycji.findMany({
      where: and(
        eq(wersjaPropozycji.semestrId, semestrId),
        prowadzacyId ? eq(wersjaPropozycji.prowadzacyId, prowadzacyId) : undefined,
      ),
      orderBy: [wersjaPropozycji.prowadzacyId, desc(wersjaPropozycji.numer)],
      with: {
        pozycje: { orderBy: (t, { asc }) => [asc(t.nazwaKursu), asc(t.forma), asc(t.id)] },
        odpowiedzi: {
          orderBy: (t, { desc }) => desc(t.dataOtrzymania),
          with: { uwagi: true, analizaAi: { with: { wskazanePozycje: true } }, rozwiazanie: true },
        },
      },
    }),
    biezacePowierzenia(baza, semestrId, prowadzacyId),
  ]);
  const dzis = dzisiaj();
  const wgOsoby = Map.groupBy(biezace, (b) => b.prowadzacyId);
  const widziane = new Set<number>();
  return wersje.map((w): PelnaPropozycja => {
    const aktualna = !widziane.has(w.prowadzacyId);
    widziane.add(w.prowadzacyId);
    const pozycje = w.pozycje.map((p) => ({
      id: p.id,
      powierzenieId: p.powierzenieZajecId,
      kod: p.kodKursu,
      kurs: p.nazwaKursu,
      forma: p.forma,
      godziny: p.liczbaGodzin,
    }));
    return {
      id: w.id,
      prowadzacyId: w.prowadzacyId,
      numer: w.numer,
      status: w.status,
      token: w.token,
      wyslana: w.dataWyslania.toISOString(),
      termin: w.terminOdpowiedzi,
      poTerminie: w.terminOdpowiedzi < dzis,
      akceptacja: w.dataAkceptacji,
      przypomnienie: w.dataPrzypomnienia?.toISOString() ?? null,
      informacja: w.dodatkowaInformacja,
      aktualna,
      nieaktualna: aktualna && rozniSie(pozycje, wgOsoby.get(w.prowadzacyId) ?? []),
      pozycje,
      odpowiedzi: w.odpowiedzi.map((o) => ({
        id: o.id,
        wersjaId: w.id,
        data: o.dataOtrzymania.toISOString(),
        kanal: o.kanal,
        rodzaj: o.rodzaj,
        tresc: o.tresc,
        zgoda: o.zgodaNaPrzekroczenie,
        uwagi: o.uwagi.map((u) => ({ pozycjaId: u.pozycjaPropozycjiId, zadanie: u.zadanie })),
        analiza: o.analizaAi && {
          id: o.analizaAi.id,
          rodzaj: o.analizaAi.rozpoznanyRodzaj,
          pewnosc: Number(o.analizaAi.pewnosc),
          wymagaWeryfikacji: o.analizaAi.wymagaWeryfikacji,
          zweryfikowana: o.analizaAi.zweryfikowana,
          pozycje: o.analizaAi.wskazanePozycje.map((x) => x.pozycjaPropozycjiId),
        },
        rozwiazanie: o.rozwiazanie && {
          data: o.rozwiazanie.dataRozwiazania.toISOString(),
          sposob: o.rozwiazanie.sposob,
          uzasadnienie: o.rozwiazanie.uzasadnienie,
        },
      })),
    };
  });
}

const PRZYJETE: StatusPropozycji[] = ["zaakceptowana", "zaakceptowanaMilczaco"];
export const przyjeta = (status: StatusPropozycji) => PRZYJETE.includes(status);

export const DOMYSLNY_TEMAT = "Propozycja powierzenia zajęć – semestr {semestr}";
export const DOMYSLNA_TRESC = `Dzień dobry,

przesyłamy propozycję powierzenia zajęć w semestrze {semestr}:

{pozycje}

Razem: {godziny}

Prosimy o odpowiedź do {termin}. Propozycję można zaakceptować albo zgłosić do niej uwagi, bez logowania:
{link}

Brak odpowiedzi w terminie oznacza zgodę (nie dotyczy obciążenia powyżej progu pisemnej zgody).`;

export const wypelnij = (szablon: string, pola: Record<string, string>) =>
  szablon.replace(/\{(\w+)\}/g, (calosc, klucz: string) => pola[klucz] ?? calosc);

export async function nowaWersja(
  tx: Tx,
  { prowadzacyId, semestrId, termin, informacja, temat = DOMYSLNY_TEMAT, tresc = DOMYSLNA_TRESC, wydzialId }: {
    prowadzacyId: number;
    semestrId: number;
    termin: string;
    informacja?: string | null;
    temat?: string;
    tresc?: string;
    wydzialId: number;
  },
) {
  const [adresat] = await tx.execute<{ id: number }>(sql`select id from prowadzacy where id = ${prowadzacyId} for update`);
  if (!adresat) throw new BladReguly("Nie ma takiego prowadzącego.");
  const p = (await tx.query.prowadzacy.findFirst({ where: (t, { eq }) => eq(t.id, prowadzacyId) }))!;
  const pozycje = await biezacePowierzenia(tx, semestrId, prowadzacyId);
  if (!pozycje.length) return null;
  const [ostatnia] = await tx
    .select({ numer: wersjaPropozycji.numer })
    .from(wersjaPropozycji)
    .where(and(eq(wersjaPropozycji.prowadzacyId, prowadzacyId), eq(wersjaPropozycji.semestrId, semestrId)))
    .orderBy(desc(wersjaPropozycji.numer))
    .limit(1);
  const [wersja] = await tx
    .insert(wersjaPropozycji)
    .values({
      prowadzacyId,
      semestrId,
      numer: (ostatnia?.numer ?? 0) + 1,
      dataWyslania: new Date(),
      terminOdpowiedzi: termin,
      dodatkowaInformacja: informacja || null,
    })
    .returning();
  await tx.insert(pozycjaPropozycji).values(
    pozycje.map((x) => ({
      wersjaPropozycjiId: wersja!.id,
      powierzenieZajecId: x.powierzenieId,
      kodKursu: x.kod,
      nazwaKursu: x.kurs,
      forma: x.forma,
      liczbaGodzin: x.godziny,
    })),
  );
  const [s] = await tx.execute<{ oznaczenie: string }>(sql`select oznaczenie from v_semestr where id = ${semestrId}`);
  const pola = {
    prowadzacy: osoba(p),
    imie: p.imie,
    semestr: s!.oznaczenie,
    pozycje: pozycje.map((x) => `• ${x.kurs} (${x.forma}), ${x.kierunek} – ${h(x.godziny)}`).join("\n"),
    godziny: h(pozycje.reduce((suma, x) => suma + x.godziny, 0)),
    termin: data(termin),
    link: linkPropozycji(wersja!.token),
  };
  const link = tresc.includes("{link}") ? "" : "\n\nOdpowiedz na propozycję: {link}";
  await zakolejkuj(tx, [
    {
      wydzialId,
      prowadzacyId,
      semestrId,
      wersjaPropozycjiId: wersja!.id,
      rodzaj: "propozycja",
      adresat: p.adresEmail,
      temat: wypelnij(temat, pola),
      tresc: wypelnij(tresc + (informacja && !tresc.includes(informacja) ? `\n\n${informacja}` : "") + link, pola),
    },
  ]);
  return { wersja: wersja!, osoba: osoba(p) };
}
