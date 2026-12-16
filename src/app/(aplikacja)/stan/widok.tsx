"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { Kafelki } from "@/components/app/kafelki";
import { StanObsady, StanPensum, StanPropozycji } from "@/components/app/stan";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, Wybor, WyborZListy } from "@/components/app/wybor";
import { DialogPowierz } from "@/components/obsada/powierz";
import { DialogObsady, type TrybObsady } from "@/components/obsada/zmien";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { data, h, nazwaPlanu, nazwiskoImie, osoba as nazwa, pasuje, STANOWISKA } from "@/lib/format";
import { zbudujIndeks, type Indeks } from "@/lib/indeks";
import { godzinyPozycji, nieobsadzone, obsadzone, procentPensum, stanPensum, type Godziny, type Stan } from "@/lib/pensum";
import type { Obsada, Osoba, Pozycja, Semestr, StatusPropozycji } from "@/lib/typy";

export type Zakladka = "obsada" | "pensum" | "propozycje";
type WierszPropozycji = { id: number; prowadzacyId: number; numer: number; status: StatusPropozycji; termin: string; wyslana: string; nieaktualna: boolean; godziny: number };
type WierszPensum = { osoba: Osoba; godziny: Godziny; stan: Stan; procent: number };

const RODZAJE_STANU = { wszystkie: "Wszystkie stany", brak: "Bez pełnego pensum", pelne: "Pełne pensum", prog: "Powyżej progu zgody", umowa: "Bez pensum" };
const GRUPY_PROPOZYCJI = { wszystkie: "Wszystkie statusy", zaakceptowane: "Zaakceptowane", oczekujace: "Oczekujące", uwagi: "Z uwagami", nowa: "Wymagają nowej wersji" };
type FiltrStanu = keyof typeof RODZAJE_STANU;
type FiltrPropozycji = keyof typeof GRUPY_PROPOZYCJI;

const grupaPropozycji = (p: WierszPropozycji): FiltrPropozycji =>
  p.status === "zgloszonoUwagi" ? "uwagi" : p.nieaktualna || p.status === "rozwiazana" ? "nowa" : p.status === "wyslana" ? "oczekujace" : "zaakceptowane";

export function WidokStanu({ obsada, semestr, wydzialId, propozycje, poczatkowa }: {
  obsada: Obsada;
  semestr: Semestr;
  wydzialId: number;
  propozycje: WierszPropozycji[];
  poczatkowa: Zakladka;
}) {
  const indeks = zbudujIndeks(obsada);
  const [zakladka, setZakladka] = useState<Zakladka>(poczatkowa);
  const [planId, setPlanId] = useState<number | null>(null);
  const [szukane, setSzukane] = useState("");
  const [problemy, setProblemy] = useState(false);
  const [filtrStanu, setFiltrStanu] = useState<FiltrStanu>("wszystkie");
  const [filtrPropozycji, setFiltrPropozycji] = useState<FiltrPropozycji>("wszystkie");
  const [osobaId, setOsobaId] = useState<number | null>(null);
  const [powierzId, setPowierzId] = useState<number | null>(null);
  const [tryb, setTryb] = useState<TrybObsady | null>(null);
  useLayoutEffect(() => () => setOsobaId(null), []);
  const zamknijPowierz = () => setPowierzId(null);
  const zamknijObsade = () => setTryb(null);

  const plany = obsada.plany.filter((p) => p.semestrId === semestr.id);
  const idPlanow = new Set(plany.map((p) => p.id));
  const pozycje = obsada.pozycje.filter((p) => idPlanow.has(p.planId));
  const osobyPlanu = planId ? new Set(pozycje.filter((p) => p.planId === planId).flatMap((p) => p.powierzenia.map((x) => x.prowadzacyId))) : null;

  const pensum: WierszPensum[] = obsada.osoby
    .filter((o) => o.wydzialId === wydzialId)
    .map((osoba) => {
      const godziny = indeks.godziny.get(osoba.id)!;
      return { osoba, godziny, stan: stanPensum(osoba.rozliczenie, godziny.razem), procent: osoba.rozliczenie ? procentPensum(osoba.rozliczenie, godziny.razem) : -1 };
    });

  const wyczysc = () => {
    setPlanId(null);
    setSzukane("");
    setProblemy(false);
    setFiltrStanu("wszystkie");
    setFiltrPropozycji("wszystkie");
  };
  const pokaz = (nowa: Zakladka, ustaw?: () => void) => {
    wyczysc();
    setZakladka(nowa);
    ustaw?.();
  };

  const suma = pozycje.reduce((s, p) => s + godzinyPozycji(p), 0);
  const gotowe = pozycje.reduce((s, p) => s + obsadzone(p), 0);
  const ile = (f: FiltrPropozycji) => propozycje.filter((p) => grupaPropozycji(p) === f).length;

  if (!plany.length) {
    return (
      <Strona tytul="Stan powierzeń" opis={`Semestr ${semestr.oznaczenie}`}>
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>W semestrze {semestr.oznaczenie} nie utworzono jeszcze planów powierzeń</EmptyTitle>
            <EmptyDescription>Utwórz plan albo wybierz inny semestr w menu.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button nativeButton={false} render={<Link href="/plany" />}>Przejdź do planów</Button></EmptyContent>
        </Empty>
      </Strona>
    );
  }

  const obsadaWidoczna = pozycje.filter(
    (p) =>
      (!planId || p.planId === planId) &&
      (!problemy || nieobsadzone(p) > 0) &&
      pasuje(szukane, p.kurs, p.kod, ...p.powierzenia.map((x) => nazwiskoImie(indeks.osoby.get(x.prowadzacyId)!))),
  );
  const pensumWidoczne = pensum.filter(
    (w) =>
      (!osobyPlanu || osobyPlanu.has(w.osoba.id)) &&
      (!problemy || !["pelne", "umowa"].includes(w.stan.rodzaj)) &&
      (filtrStanu === "wszystkie" || w.stan.rodzaj === filtrStanu || (filtrStanu === "prog" && ["zgoda", "limit"].includes(w.stan.rodzaj))) &&
      pasuje(szukane, nazwa(w.osoba), w.osoba.katedra),
  );
  const propozycjeWidoczne = propozycje.filter(
    (p) =>
      (!osobyPlanu || osobyPlanu.has(p.prowadzacyId)) &&
      (!problemy || grupaPropozycji(p) !== "zaakceptowane") &&
      (filtrPropozycji === "wszystkie" || grupaPropozycji(p) === filtrPropozycji) &&
      pasuje(szukane, nazwa(indeks.osoby.get(p.prowadzacyId)!)),
  );

  const kolumnyObsady: Kolumna<Pozycja>[] = [
    { id: "plan", nazwa: "Plan", wartosc: (p) => nazwaPlanu(indeks.plany.get(p.planId)!), klasa: "min-w-44 text-muted-foreground" },
    { id: "kurs", nazwa: "Kurs", wartosc: (p) => p.kurs, klasa: "min-w-52 font-medium" },
    { id: "forma", nazwa: "Forma", wartosc: (p) => p.forma, komorka: (p) => <Badge variant="secondary">{p.forma}</Badge> },
    { id: "grupy", nazwa: "Grupy", liczba: true, wartosc: (p) => p.grupy },
    { id: "godziny", nazwa: "Godziny", liczba: true, wartosc: godzinyPozycji },
    { id: "obsadzone", nazwa: "Obsadzone", liczba: true, wartosc: obsadzone },
    { id: "stan", nazwa: "Stan", wartosc: nieobsadzone, komorka: (p) => <StanObsady brak={nieobsadzone(p)} /> },
    {
      id: "akcje",
      nazwa: <span className="sr-only">Akcje</span>,
      komorka: (p) =>
        nieobsadzone(p) > 0 && !indeks.plany.get(p.planId)!.dataZatwierdzenia ? (
          <Button size="sm" onClick={() => setPowierzId(p.id)}>Powierz</Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setTryb({ pozycja: p })}>Zmień obsadę</Button>
        ),
    },
  ];
  const kolumnyPensum: Kolumna<WierszPensum>[] = [
    { id: "osoba", nazwa: "Prowadzący", wartosc: (w) => nazwiskoImie(w.osoba), klasa: "min-w-48 font-medium", komorka: (w) => nazwa(w.osoba) },
    { id: "katedra", nazwa: "Katedra", wartosc: (w) => w.osoba.katedra },
    { id: "zimowy", nazwa: "Zima", liczba: true, wartosc: (w) => w.godziny.zimowy },
    { id: "letni", nazwa: "Lato", liczba: true, wartosc: (w) => w.godziny.letni },
    { id: "razem", nazwa: "Razem", liczba: true, wartosc: (w) => w.godziny.razem },
    { id: "pensum", nazwa: "Pensum", liczba: true, wartosc: (w) => w.osoba.rozliczenie?.pensum, komorka: (w) => w.osoba.rozliczenie?.pensum ?? "–" },
    { id: "procent", nazwa: "Realizacja", liczba: true, wartosc: (w) => w.procent, komorka: (w) => (w.procent < 0 ? "–" : `${w.procent}%`) },
    { id: "stan", nazwa: "Stan", wartosc: (w) => w.stan.opis, komorka: (w) => <StanPensum stan={w.stan} /> },
  ];
  const kolumnyPropozycji: Kolumna<WierszPropozycji>[] = [
    { id: "osoba", nazwa: "Prowadzący", wartosc: (p) => nazwiskoImie(indeks.osoby.get(p.prowadzacyId)!), klasa: "min-w-48 font-medium", komorka: (p) => nazwa(indeks.osoby.get(p.prowadzacyId)!) },
    { id: "numer", nazwa: "Wersja", liczba: true, wartosc: (p) => p.numer },
    { id: "godziny", nazwa: "Godziny", liczba: true, wartosc: (p) => p.godziny },
    { id: "wyslana", nazwa: "Wysłana", wartosc: (p) => p.wyslana, komorka: (p) => data(p.wyslana) },
    { id: "termin", nazwa: "Termin", wartosc: (p) => p.termin, komorka: (p) => data(p.termin) },
    { id: "status", nazwa: "Status", wartosc: (p) => grupaPropozycji(p), komorka: (p) => <StanPropozycji status={p.status} nieaktualna={p.nieaktualna} /> },
  ];

  return (
    <Strona tytul="Stan powierzeń" opis={`Semestr ${semestr.oznaczenie}, pensum za rok ${semestr.rok}`}>
      <Kafelki
        kafelki={[
          { nazwa: "Do powierzenia", wartosc: h(suma), onClick: () => pokaz("obsada") },
          { nazwa: "Obsadzone", wartosc: h(gotowe), opis: suma ? `${Math.round((gotowe / suma) * 100)}%` : undefined, onClick: () => pokaz("obsada") },
          { nazwa: "Nieobsadzone", wartosc: h(suma - gotowe), ton: suma > gotowe ? "ostrzezenie" : "dobry", onClick: () => pokaz("obsada", () => setProblemy(true)) },
          { nazwa: "Bez pełnego pensum", wartosc: pensum.filter((w) => w.stan.rodzaj === "brak").length, onClick: () => pokaz("pensum", () => setFiltrStanu("brak")) },
          { nazwa: "Powyżej progu zgody", wartosc: pensum.filter((w) => ["zgoda", "limit"].includes(w.stan.rodzaj)).length, onClick: () => pokaz("pensum", () => setFiltrStanu("prog")) },
          { nazwa: "Propozycje zaakceptowane", wartosc: ile("zaakceptowane"), onClick: () => pokaz("propozycje", () => setFiltrPropozycji("zaakceptowane")) },
          { nazwa: "Oczekujące", wartosc: ile("oczekujace"), onClick: () => pokaz("propozycje", () => setFiltrPropozycji("oczekujace")) },
          { nazwa: "Z uwagami", wartosc: ile("uwagi"), ton: ile("uwagi") ? "ostrzezenie" : "zwykly", onClick: () => pokaz("propozycje", () => setFiltrPropozycji("uwagi")) },
        ]}
      />
      <Tabs value={zakladka} onValueChange={(z) => setZakladka(z as Zakladka)}>
        <div className="flex flex-wrap items-center gap-2">
          <TabsList>
            <TabsTrigger value="obsada">Obsada</TabsTrigger>
            <TabsTrigger value="pensum">Pensum</TabsTrigger>
            <TabsTrigger value="propozycje">Propozycje</TabsTrigger>
          </TabsList>
          <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder={zakladka === "obsada" ? "Kurs albo prowadzący" : "Prowadzący albo katedra"} />
          <WyborZListy className="w-64" placeholder="Wszystkie plany" opcje={plany.map((p) => ({ value: p.id, label: nazwaPlanu(p), opis: p.kierunek }))} wartosc={planId} onZmiana={setPlanId} />
          {zakladka === "pensum" ? <Wybor etykieta="Stan pensum" opcje={RODZAJE_STANU} wartosc={filtrStanu} onZmiana={setFiltrStanu} /> : null}
          {zakladka === "propozycje" ? <Wybor etykieta="Status propozycji" opcje={GRUPY_PROPOZYCJI} wartosc={filtrPropozycji} onZmiana={setFiltrPropozycji} /> : null}
          <Field orientation="horizontal" className="w-auto">
            <Switch id="problemy" checked={problemy} onCheckedChange={setProblemy} />
            <FieldLabel htmlFor="problemy" className="font-normal">Tylko problemy</FieldLabel>
          </Field>
        </div>
        <TabsContent value="obsada" className="pt-2">
          <Tabela kolumny={kolumnyObsady} wiersze={obsadaWidoczna} klucz={(p) => p.id} sortuj={{ id: "stan", malejaco: true }} onWyczysc={wyczysc} />
        </TabsContent>
        <TabsContent value="pensum" className="pt-2">
          <Tabela kolumny={kolumnyPensum} wiersze={pensumWidoczne} klucz={(w) => w.osoba.id} onWiersz={(w) => setOsobaId(w.osoba.id)} onWyczysc={wyczysc} />
        </TabsContent>
        <TabsContent value="propozycje" className="pt-2">
          <Tabela kolumny={kolumnyPropozycji} wiersze={propozycjeWidoczne} klucz={(p) => p.id} onWiersz={(p) => setOsobaId(p.prowadzacyId)} onWyczysc={wyczysc} />
        </TabsContent>
      </Tabs>
      <Sheet open={osobaId !== null} onOpenChange={(o) => !o && setOsobaId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {osobaId ? <Szczegoly indeks={indeks} osoba={indeks.osoby.get(osobaId)!} propozycja={propozycje.find((p) => p.prowadzacyId === osobaId)} /> : null}
        </SheetContent>
      </Sheet>
      <DialogPowierz indeks={indeks} pozycja={powierzId ? (indeks.pozycje.get(powierzId) ?? null) : null} onZamknij={zamknijPowierz} />
      <DialogObsady indeks={indeks} tryb={tryb} onZamknij={zamknijObsade} />
    </Strona>
  );
}

export function ListaPowierzen({ indeks, osobaId }: { indeks: Indeks; osobaId: number }) {
  return (
    <>
      {indeks.obsada.semestry.map((s) => {
        const moje = indeks.obsada.pozycje.flatMap((p) =>
          indeks.plany.get(p.planId)!.semestrId === s.id ? p.powierzenia.filter((x) => x.prowadzacyId === osobaId).map((x) => ({ ...x, pozycja: p })) : [],
        );
        const osoba = indeks.osoby.get(osobaId)!;
        const inne = osoba.rozliczenie?.inne[s.rodzaj] ?? 0;
        const poza = osoba.pozaWydzialem[s.rodzaj];
        return (
          <section key={s.id} className="flex flex-col gap-1">
            <h3 className="flex justify-between text-sm font-medium">
              <span>Semestr {s.oznaczenie}</span>
              <span className="tabular-nums">{h(indeks.godziny.get(osobaId)![s.rodzaj])}</span>
            </h3>
            <ul className="divide-y rounded-lg border text-sm">
              {moje.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <Link href={`/plany/${x.pozycja.planId}`} className="min-w-0 hover:underline">
                    <span className="block truncate">{x.pozycja.kurs} ({x.pozycja.forma})</span>
                    <span className="block truncate text-xs text-muted-foreground">{nazwaPlanu(indeks.plany.get(x.pozycja.planId)!)}</span>
                  </Link>
                  <span className="shrink-0 tabular-nums">{h(x.godziny)}</span>
                </li>
              ))}
              {poza ? <li className="flex justify-between px-3 py-2"><span>Zajęcia na innych wydziałach</span><span className="tabular-nums">{h(poza)}</span></li> : null}
              {inne ? <li className="flex justify-between px-3 py-2"><span>Prace dyplomowe i inne godziny</span><span className="tabular-nums">{h(inne)}</span></li> : null}
              {!moje.length && !inne && !poza ? <li className="px-3 py-2 text-muted-foreground">Brak powierzeń</li> : null}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Szczegoly({ indeks, osoba, propozycja }: { indeks: Indeks; osoba: Osoba; propozycja?: WierszPropozycji }) {
  const r = osoba.rozliczenie;
  const godziny = indeks.godziny.get(osoba.id)!;
  return (
    <>
      <SheetHeader>
        <SheetTitle>{nazwa(osoba)}</SheetTitle>
        <SheetDescription>
          {[osoba.katedra, r ? `${STANOWISKA[r.stanowisko]}, grupa ${r.grupa}` : "bez pensum"].filter(Boolean).join(", ")}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-4">
        <div className="flex flex-wrap gap-2">
          <StanPensum stan={stanPensum(r, godziny.razem)} />
          <StanPropozycji status={propozycja?.status ?? null} nieaktualna={propozycja?.nieaktualna} />
        </div>
        {r ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm tabular-nums [&_dt]:text-muted-foreground">
            <dt>Godziny w roku</dt><dd>{h(godziny.razem)} ({procentPensum(r, godziny.razem)}%)</dd>
            <dt>Pensum</dt><dd>{h(r.pensum)}{r.znizki ? ` (zniżki ${h(r.znizki)})` : ""}</dd>
            <dt>Norma</dt><dd>{h(r.pensumBazowe)}, etat {r.etat.toLocaleString("pl-PL")}</dd>
            <dt>Próg pisemnej zgody</dt><dd>{h(r.progGodzin)} ({r.prog}%)</dd>
            <dt>Limit maksymalny</dt><dd>{h(r.limit)}</dd>
          </dl>
        ) : null}
        <ListaPowierzen indeks={indeks} osobaId={osoba.id} />
      </div>
      <SheetFooter>
        <Button variant="outline" nativeButton={false} render={<Link href={`/prowadzacy/${osoba.id}`} />}>Otwórz dane prowadzącego</Button>
      </SheetFooter>
    </>
  );
}
