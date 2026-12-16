"use client";

import { PlusIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { StanPensum } from "@/components/app/stan";
import { WyborZListy } from "@/components/app/wybor";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { FORMY, h, osoba as nazwa } from "@/lib/format";
import { razem, type Indeks } from "@/lib/indeks";
import { godzinyPozycji, stanPensum } from "@/lib/pensum";
import type { Pozycja } from "@/lib/typy";
import { cn } from "@/lib/utils";
import { dorobGrupe, powierzGodziny } from "@/server/akcje/obsada";
import { Ostrzezenia } from "./ostrzezenia";

export type TrybObsady = { pozycja: Pozycja; nowaGrupa?: boolean; grupy?: number; zgloszenieId?: number };
type Props = { indeks: Indeks; tryb: TrybObsady | null; onZamknij: () => void };

export function DialogObsady({ indeks, tryb, onZamknij }: Props) {
  useLayoutEffect(() => onZamknij, [onZamknij]);
  return (
    <Dialog open={tryb !== null} onOpenChange={(o) => !o && onZamknij()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        {tryb ? <Formularz key={`${tryb.pozycja.id}-${tryb.nowaGrupa}`} indeks={indeks} tryb={tryb} onZamknij={onZamknij} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Formularz({ indeks, tryb, onZamknij }: Props & { tryb: TrybObsady }) {
  const { pozycja, nowaGrupa, zgloszenieId } = tryb;
  const zatwierdzony = Boolean(indeks.plany.get(pozycja.planId)?.dataZatwierdzenia);
  const bylo = new Map<number, number>();
  for (const p of pozycja.powierzenia) bylo.set(p.prowadzacyId, (bylo.get(p.prowadzacyId) ?? 0) + p.godziny);

  const [wiersze, setWiersze] = useState(() => [...bylo].map(([id, g]) => ({ id, tekst: String(g) })));
  const [noweGrupy, setNoweGrupy] = useState(String(tryb.grupy ?? 1));
  const [propozycje, setPropozycje] = useState(true);
  const [trwa, wykonaj] = useAkcja();

  const liczbaNowych = nowaGrupa ? Math.max(0, Math.trunc(Number(noweGrupy)) || 0) : 0;
  const potrzeba = godzinyPozycji(pozycja) + liczbaNowych * pozycja.godzinyGrupy;
  const dane = wiersze.map((w) => ({ ...w, godziny: Number(w.tekst || 0), osoba: indeks.osoby.get(w.id)!, bylo: bylo.get(w.id) ?? 0 }));
  const zle = dane.some((w) => !Number.isInteger(w.godziny) || w.godziny < 0);
  const suma = dane.reduce((s, w) => s + (w.godziny || 0), 0);
  const roznica = potrzeba - suma;
  const ponadLimit = dane.some((w) => {
    const po = razem(indeks, w.id) - w.bylo + w.godziny;
    return w.osoba.rozliczenie && w.godziny > w.bylo && po > w.osoba.rozliczenie.limit;
  });
  const musiPelna = zatwierdzony;
  const blokada = zle || roznica < 0 || ponadLimit || (musiPelna && roznica !== 0) || (nowaGrupa && liczbaNowych < 1);

  const dostepni = (indeks.obsada.kompetencje[pozycja.kursId] ?? [])
    .filter((id) => !wiersze.some((w) => w.id === id))
    .map((id) => indeks.osoby.get(id)!)
    .filter(Boolean)
    .map((o) => ({
      value: o.id,
      label: nazwa(o),
      opis: o.rozliczenie ? `${razem(indeks, o.id)} z ${h(o.rozliczenie.pensum)} pensum` : `${h(razem(indeks, o.id))}, bez pensum`,
    }));

  const ustaw = (id: number, tekst: string) => setWiersze((x) => x.map((w) => (w.id === id ? { ...w, tekst } : w)));

  const zapisz = () => {
    const zmiany = [
      ...dane.filter((w) => w.godziny !== w.bylo).map((w) => ({ prowadzacyId: w.id, godziny: w.godziny, bylo: w.bylo })),
      ...[...bylo].filter(([id]) => !wiersze.some((w) => w.id === id)).map(([id, g]) => ({ prowadzacyId: id, godziny: 0, bylo: g })),
    ];
    if (nowaGrupa) {
      wykonaj(
        () => dorobGrupe({ zapotrzebowanieId: pozycja.id, liczbaGrup: liczbaNowych, zmiany, zgloszenieId, wyslijPropozycje: propozycje }),
        onZamknij,
      );
    } else if (!zmiany.length) onZamknij();
    else wykonaj(() => powierzGodziny({ zapotrzebowanieId: pozycja.id, zmiany }), onZamknij);
  };

  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); if (!blokada) zapisz(); }}>
      <DialogHeader>
        <DialogTitle>{nowaGrupa ? "Dorób grupę" : "Zmień obsadę"}</DialogTitle>
        <DialogDescription>
          {pozycja.kurs}, {FORMY[pozycja.forma]}. Grupy: {pozycja.grupy}, po {h(pozycja.godzinyGrupy)}.
        </DialogDescription>
      </DialogHeader>
      {zatwierdzony ? (
        <Alert className="border-dashed">
          <TriangleAlertIcon />
          <AlertTitle>Plan jest zatwierdzony</AlertTitle>
          <AlertDescription>Pozycja musi pozostać w pełni obsadzona. {nowaGrupa ? "Dział kształcenia dostanie powiadomienie o nowej grupie." : "Zmiana będzie oznaczona jako wprowadzona po zatwierdzeniu."}</AlertDescription>
        </Alert>
      ) : null}
      <FieldGroup className="gap-4">
        {nowaGrupa ? (
          <Field>
            <FieldLabel htmlFor="nowe-grupy">Liczba nowych grup</FieldLabel>
            <Input id="nowe-grupy" type="number" min={1} max={50} className="w-28" value={noweGrupy} onChange={(e) => setNoweGrupy(e.target.value)} />
            <FieldDescription>Do powierzenia dojdzie {h(liczbaNowych * pozycja.godzinyGrupy)}.</FieldDescription>
          </Field>
        ) : null}
        <div className="flex flex-col gap-2">
          {dane.map((w) => {
            const przed = razem(indeks, w.id);
            const po = przed - w.bylo + (w.godziny || 0);
            return (
              <div key={w.id} className="flex flex-col gap-2 rounded-lg border p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex min-w-40 flex-1 flex-col text-sm">
                    <span>{nazwa(w.osoba)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      w roku {przed === po ? h(po) : `${przed} → ${h(po)}`}
                      {w.osoba.rozliczenie ? `, pensum ${h(w.osoba.rozliczenie.pensum)}` : ""}
                    </span>
                  </span>
                  <StanPensum stan={stanPensum(w.osoba.rozliczenie, po)} />
                  <Input
                    inputMode="numeric"
                    className="w-20 text-right"
                    aria-label={`Godziny: ${nazwa(w.osoba)}`}
                    value={w.tekst}
                    aria-invalid={!Number.isInteger(w.godziny) || w.godziny < 0}
                    onChange={(e) => ustaw(w.id, e.target.value)}
                  />
                  <Button type="button" variant="ghost" size="icon" aria-label={`Usuń: ${nazwa(w.osoba)}`} onClick={() => setWiersze((x) => x.filter((y) => y.id !== w.id))}>
                    <Trash2Icon />
                  </Button>
                </div>
                {w.godziny > w.bylo ? <Ostrzezenia indeks={indeks} osoba={w.osoba} przed={przed} po={po} /> : null}
              </div>
            );
          })}
          {!dane.length ? <p className="text-sm text-muted-foreground">Nikt nie prowadzi jeszcze tej formy zajęć.</p> : null}
        </div>
        <Field>
          <FieldLabel htmlFor="dodaj-osobe"><PlusIcon className="size-4" />Dodaj prowadzącego</FieldLabel>
          <WyborZListy
            key={wiersze.length}
            id="dodaj-osobe"
            opcje={dostepni}
            wartosc={null}
            placeholder="Wybierz osobę, która może prowadzić ten kurs"
            onZmiana={(id) => id && setWiersze((x) => [...x, { id, tekst: String(Math.max(0, Math.min(roznica, pozycja.godzinyGrupy)) || "") }])}
          />
        </Field>
        {nowaGrupa ? (
          <Field orientation="horizontal">
            <Checkbox id="wyslij" checked={propozycje} onCheckedChange={(x) => setPropozycje(x === true)} />
            <FieldLabel htmlFor="wyslij" className="font-normal">Wyślij nową wersję propozycji osobom, którym przybyło godzin</FieldLabel>
          </Field>
        ) : null}
      </FieldGroup>
      <div className={cn("flex justify-between rounded-lg bg-muted px-3 py-2 text-sm tabular-nums", (roznica < 0 || (musiPelna && roznica !== 0)) && "text-destructive")} aria-live="polite">
        <span>Obsadzone {suma} z {h(potrzeba)}</span>
        <span>{roznica === 0 ? "komplet" : roznica > 0 ? `brakuje ${h(roznica)}` : `o ${h(-roznica)} za dużo`}</span>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onZamknij}>Anuluj</Button>
        <Button type="submit" disabled={trwa || blokada}>
          {trwa ? <Spinner data-icon="inline-start" /> : null}
          {nowaGrupa ? "Dorób grupę" : "Zapisz obsadę"}
        </Button>
      </DialogFooter>
    </form>
  );
}
