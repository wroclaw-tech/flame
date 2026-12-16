"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Wybor, WyborZListy } from "@/components/app/wybor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { h, INNE_GODZINY, STANOWISKA, ZNIZKI } from "@/lib/format";
import { zapiszRozliczenie } from "@/server/akcje/prowadzacy";
import type { DaneOsoby, Norma, RozliczenieOsoby } from "@/server/dane";

type Znizka = Omit<RozliczenieOsoby["znizki"][number], "liczbaGodzin"> & { godziny: string };
type Inna = Omit<RozliczenieOsoby["inne"][number], "liczbaGodzin"> & { godziny: string };
const SEMESTRY = { zimowy: "zima", letni: "lato" };
const liczba = (t: string) => Number(t.replace(",", ".") || NaN);
const suma = (lista: { godziny: string }[]) => lista.reduce((s, x) => s + (liczba(x.godziny) || 0), 0);
const doTekstu = <T extends { liczbaGodzin: number }>({ liczbaGodzin, ...x }: T) => ({ ...x, godziny: String(liczbaGodzin) });

export function Pensum({ osoba, rokId, rok, rozliczenie, normy, godziny }: { osoba: DaneOsoby; rokId: number; rok: string; rozliczenie: RozliczenieOsoby | null; normy: Norma[]; godziny: number }) {
  const [normaId, setNormaId] = useState<number | null>(rozliczenie?.normaPensumId ?? null);
  const [etat, setEtat] = useState(String(rozliczenie?.wymiarEtatu ?? 1).replace(".", ","));
  const [zgoda, setZgoda] = useState(rozliczenie?.zgodaProrektora ?? false);
  const [znizki, setZnizki] = useState<Znizka[]>(() => (rozliczenie?.znizki ?? []).map(doTekstu));
  const [inne, setInne] = useState<Inna[]>(() => (rozliczenie?.inne ?? []).map(doTekstu));
  const [trwa, wykonaj] = useAkcja();
  const norma = normy.find((n) => n.id === normaId);
  const razem = godziny + suma(inne);
  const zmien = <T,>(ustaw: (f: (s: T[]) => T[]) => void, i: number, z: Partial<T>) => ustaw((s) => s.map((x, j) => (j === i ? { ...x, ...z } : x)));

  return (
    <form
      className="max-w-3xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (!normaId) return;
        wykonaj(() =>
          zapiszRozliczenie({
            prowadzacyId: osoba.id,
            rokId,
            normaPensumId: normaId,
            wymiarEtatu: liczba(etat),
            zgodaProrektora: zgoda && Boolean(norma?.limitZeZgoda),
            znizki: znizki.map(({ godziny: g, ...x }) => ({ ...x, liczbaGodzin: liczba(g) })),
            inne: inne.map(({ godziny: g, ...x }) => ({ ...x, liczbaGodzin: liczba(g) })),
          }),
        );
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>Rozliczenie pensum w roku {rok}</CardTitle>
          <CardDescription>Godziny inne niż powierzone zajęcia też liczą się do pensum.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <Field>
                <FieldLabel htmlFor="norma">Grupa pracownicza i stanowisko</FieldLabel>
                <WyborZListy id="norma" wyczysc={false} placeholder="Wybierz stanowisko" wartosc={normaId} onZmiana={setNormaId}
                  opcje={normy.map((n) => ({ value: n.id, label: `${STANOWISKA[n.stanowisko]}, ${n.grupa}`, opis: `${h(n.pensum)}, zgoda powyżej ${n.prog}%, limit ${n.limit}%` }))} />
              </Field>
              <Field>
                <FieldLabel htmlFor="etat">Wymiar etatu</FieldLabel>
                <Input id="etat" inputMode="decimal" value={etat} onChange={(e) => setEtat(e.target.value)} />
              </Field>
            </div>
            {norma?.limitZeZgoda ? (
              <Field orientation="horizontal">
                <Switch id="prorektor" checked={zgoda} onCheckedChange={setZgoda} />
                <div className="flex flex-col">
                  <FieldLabel htmlFor="prorektor">Zgoda prorektora na wyższy limit</FieldLabel>
                  <FieldDescription>Limit rośnie z {norma.limit}% do {norma.limitZeZgoda}% pensum (RB6).</FieldDescription>
                </div>
              </Field>
            ) : null}
            <FieldSet>
              <FieldLegend variant="label">Zniżki, razem {h(suma(znizki))}</FieldLegend>
              {znizki.map((z, i) => (
                <div key={i} className="flex flex-wrap gap-2">
                  <Wybor etykieta="Podstawa zniżki" className="w-52" opcje={ZNIZKI} wartosc={z.podstawa} onZmiana={(podstawa) => zmien(setZnizki, i, { podstawa })} />
                  <Input className="min-w-40 flex-1" aria-label="Opis zniżki" placeholder="Opis" value={z.opis} onChange={(e) => zmien(setZnizki, i, { opis: e.target.value })} />
                  <Input className="w-20 text-right" inputMode="numeric" aria-label="Godziny zniżki" placeholder="h" value={z.godziny} onChange={(e) => zmien(setZnizki, i, { godziny: e.target.value })} />
                  <Button type="button" variant="ghost" size="icon" aria-label="Usuń zniżkę" onClick={() => setZnizki((s) => s.filter((_, j) => j !== i))}><Trash2Icon /></Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setZnizki((s) => [...s, { podstawa: "pelnionaFunkcja", opis: "", godziny: "" }])}><PlusIcon data-icon="inline-start" />Dodaj zniżkę</Button>
            </FieldSet>
            <FieldSet>
              <FieldLegend variant="label">Prace dyplomowe i inne godziny, razem {h(suma(inne))}</FieldLegend>
              {inne.map((x, i) => (
                <div key={i} className="flex flex-wrap gap-2">
                  <Wybor etykieta="Semestr" className="w-24" opcje={SEMESTRY} wartosc={x.semestr} onZmiana={(semestr) => zmien(setInne, i, { semestr })} />
                  <Wybor etykieta="Rodzaj godzin" className="w-52" opcje={INNE_GODZINY} wartosc={x.rodzaj} onZmiana={(rodzaj) => zmien(setInne, i, { rodzaj })} />
                  <Input className="min-w-32 flex-1" aria-label="Opis godzin" placeholder="Opis" value={x.opis} onChange={(e) => zmien(setInne, i, { opis: e.target.value })} />
                  <Input className="w-20 text-right" inputMode="numeric" aria-label="Liczba godzin" placeholder="h" value={x.godziny} onChange={(e) => zmien(setInne, i, { godziny: e.target.value })} />
                  <Button type="button" variant="ghost" size="icon" aria-label="Usuń godziny" onClick={() => setInne((s) => s.filter((_, j) => j !== i))}><Trash2Icon /></Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setInne((s) => [...s, { semestr: "zimowy", rodzaj: "pracaDyplomowa", opis: "", godziny: "" }])}><PlusIcon data-icon="inline-start" />Dodaj godziny</Button>
            </FieldSet>
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex-wrap justify-between gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">Godziny w roku po zapisaniu: {h(razem)}</span>
          <Button type="submit" disabled={trwa || !normaId}>{trwa ? <Spinner data-icon="inline-start" /> : null}Zapisz rozliczenie</Button>
        </CardFooter>
      </Card>
    </form>
  );
}
