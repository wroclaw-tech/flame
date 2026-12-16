"use client";

import { SparklesIcon } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { zaproponujPrzydzial, type Szkic } from "@/lib/automat";
import { h, osoba as nazwa } from "@/lib/format";
import { preferencjaOsoby, razem, type Indeks } from "@/lib/indeks";
import { powierzWiele } from "@/server/akcje/obsada";

export function PrzydzialAutomatyczny({ indeks, plany }: { indeks: Indeks; plany: number[] }) {
  const [szkic, setSzkic] = useState<Szkic | null>(null);
  const [odrzucone, setOdrzucone] = useState<Set<number>>(new Set());
  const [trwa, wykonaj] = useAkcja();
  useLayoutEffect(() => () => setSzkic(null), []);
  const wybrane = szkic?.przydzialy.filter((_, i) => !odrzucone.has(i)) ?? [];

  return (
    <>
      <Button
        variant="outline"
        disabled={!plany.length}
        onClick={() => {
          setOdrzucone(new Set());
          setSzkic(zaproponujPrzydzial(indeks.obsada, new Set(plany)));
        }}
      >
        <SparklesIcon data-icon="inline-start" />
        Zaproponuj przydział
      </Button>
      <Dialog open={szkic !== null} onOpenChange={(o) => !o && setSzkic(null)}>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Wstępny przydział</DialogTitle>
            <DialogDescription>
              Uwzględnia listę kursów prowadzących, ich preferencje i brakujące pensum. Nikt nie dostaje godzin ponad pensum.
            </DialogDescription>
          </DialogHeader>
          {szkic?.przydzialy.length ? (
            <div className="flex flex-col divide-y rounded-lg border">
              {szkic.przydzialy.map((p, i) => {
                const pozycja = indeks.pozycje.get(p.zapotrzebowanieId)!;
                const osoba = indeks.osoby.get(p.prowadzacyId)!;
                const preferencja = preferencjaOsoby(indeks, osoba.id, pozycja);
                return (
                  <label key={`${p.zapotrzebowanieId}-${p.prowadzacyId}`} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                    <Checkbox
                      checked={!odrzucone.has(i)}
                      onCheckedChange={(tak) => {
                        const nowe = new Set(odrzucone);
                        if (tak) nowe.delete(i);
                        else nowe.add(i);
                        setOdrzucone(nowe);
                      }}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{pozycja.kurs} ({pozycja.forma})</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {nazwa(osoba)}, teraz {razem(indeks, osoba.id)} z {h(osoba.rozliczenie!.pensum)}
                        {preferencja ? `, ${preferencja}` : ""}
                      </span>
                    </span>
                    <span className="tabular-nums">+{h(p.godziny - p.bylo)}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>Brak propozycji</EmptyTitle>
                <EmptyDescription>
                  Wszystko jest obsadzone albo nikt uprawniony nie ma wolnych godzin w ramach pensum.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {szkic?.pozostalo.length ? (
            <div className="flex flex-col gap-1 text-sm">
              <p className="font-medium">Do obsadzenia ręcznie</p>
              <ul className="list-disc pl-5 text-muted-foreground">
                {szkic.pozostalo.map(({ pozycja, godziny }) => (
                  <li key={pozycja.id}>{pozycja.kurs} ({pozycja.forma}): {h(godziny)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSzkic(null)}>Anuluj</Button>
            <Button
              disabled={trwa || !wybrane.length}
              onClick={() =>
                wykonaj(
                  () =>
                    powierzWiele({
                      opis: "Wstępny przydział",
                      pozycje: [...Map.groupBy(wybrane, (p) => p.zapotrzebowanieId)].map(([zapotrzebowanieId, lista]) => ({
                        zapotrzebowanieId,
                        zmiany: lista.map(({ prowadzacyId, godziny, bylo }) => ({ prowadzacyId, godziny, bylo })),
                      })),
                    }),
                  () => setSzkic(null),
                )
              }
            >
              {trwa ? <Spinner data-icon="inline-start" /> : null}
              Zapisz wybrane ({wybrane.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
