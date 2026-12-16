"use client";

import { CircleCheckIcon } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { data } from "@/lib/format";
import { sprawdzPlan, zatwierdzPlan } from "@/server/akcje/plany";
import type { OcenaPlanu } from "@/server/plany";

const NAGLOWKI = {
  godziny: "Nieobsadzone godziny",
  propozycja: "Propozycje bez akceptacji",
  zgoda: "Brak pisemnej zgody (RB6)",
  limit: "Przekroczony limit godzin (RB6)",
};

export function ZatwierdzPlan({ planId }: { planId: number }) {
  const [ocena, setOcena] = useState<OcenaPlanu | null>(null);
  const [przyczyna, setPrzyczyna] = useState("");
  const [sprawdza, sprawdz] = useAkcja();
  const [trwa, wykonaj] = useAkcja();
  useLayoutEffect(() => () => setOcena(null), []);
  const gotowy = ocena && !ocena.blokady.length;

  return (
    <>
      <Button disabled={sprawdza} onClick={() => sprawdz(() => sprawdzPlan({ planId }), (d) => setOcena(d ?? null))}>
        {sprawdza ? <Spinner data-icon="inline-start" /> : null}
        Zatwierdź plan
      </Button>
      <Dialog open={ocena !== null} onOpenChange={(o) => !o && setOcena(null)}>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
          {ocena ? (
            <>
              <DialogHeader>
                <DialogTitle>{gotowy ? "Zatwierdź plan powierzeń" : "Plan nie jest jeszcze gotowy"}</DialogTitle>
                <DialogDescription>
                  {ocena.nazwa}, semestr {ocena.semestr}. Termin przekazania: {data(ocena.termin)}.
                </DialogDescription>
              </DialogHeader>
              {gotowy ? (
                <>
                  <Alert>
                    <CircleCheckIcon />
                    <AlertTitle>Wszystkie warunki są spełnione (RB10)</AlertTitle>
                    <AlertDescription>
                      Po zatwierdzeniu plan trafi do działu kształcenia. Tej operacji nie można cofnąć.
                    </AlertDescription>
                  </Alert>
                  {ocena.poTerminie ? (
                    <Field>
                      <FieldLabel htmlFor="przyczyna">Przyczyna opóźnienia</FieldLabel>
                      <Textarea id="przyczyna" value={przyczyna} onChange={(e) => setPrzyczyna(e.target.value)} />
                      <FieldDescription>Termin przekazania minął {data(ocena.termin)}.</FieldDescription>
                    </Field>
                  ) : null}
                </>
              ) : (
                <div className="flex flex-col gap-4">
                  {Object.entries(Object.groupBy(ocena.blokady, (b) => b.rodzaj)).map(([rodzaj, lista]) => (
                    <section key={rodzaj} className="flex flex-col gap-1">
                      <h3 className="text-sm font-medium">
                        {NAGLOWKI[rodzaj as keyof typeof NAGLOWKI]} ({lista.length})
                      </h3>
                      <ul className="flex max-h-48 list-disc flex-col gap-0.5 overflow-y-auto pl-5 text-sm text-muted-foreground">
                        {lista.map((b) => (
                          <li key={b.tekst}>{b.tekst}</li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setOcena(null)}>{gotowy ? "Anuluj" : "Zamknij"}</Button>
                {gotowy ? (
                  <Button
                    disabled={trwa || (ocena.poTerminie && przyczyna.trim().length < 10)}
                    onClick={() => wykonaj(() => zatwierdzPlan({ planId, przyczyna }), () => setOcena(null))}
                  >
                    {trwa ? <Spinner data-icon="inline-start" /> : null}
                    Zatwierdź plan
                  </Button>
                ) : (
                  <Button nativeButton={false} render={<Link href="/propozycje" />}>Przejdź do propozycji</Button>
                )}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
