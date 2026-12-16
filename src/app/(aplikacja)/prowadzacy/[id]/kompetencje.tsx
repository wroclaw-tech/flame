"use client";

import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Szukaj } from "@/components/app/wybor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { pasuje } from "@/lib/format";
import { zapiszKompetencje } from "@/server/akcje/prowadzacy";
import type { DaneOsoby, Kurs } from "@/server/dane";

export function Kompetencje({ osoba, kursy }: { osoba: DaneOsoby; kursy: Kurs[] }) {
  const [wybrane, setWybrane] = useState(() => new Set(osoba.kompetencje));
  const [szukane, setSzukane] = useState("");
  const [tylkoWybrane, setTylkoWybrane] = useState(osoba.kompetencje.length > 0);
  const [trwa, wykonaj] = useAkcja();
  const widoczne = kursy.filter((k) => (szukane || !tylkoWybrane || wybrane.has(k.id)) && pasuje(szukane, k.nazwa, k.kod));
  const zmienione = wybrane.size !== osoba.kompetencje.length || osoba.kompetencje.some((id) => !wybrane.has(id));
  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>Kursy, które może prowadzić</CardTitle>
        <CardDescription>Tylko te kursy można powierzyć tej osobie. Wybrane: {wybrane.size}.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Dodaj kurs: nazwa albo kod" />
          <Field orientation="horizontal" className="w-auto">
            <Switch id="tylko-wybrane" checked={tylkoWybrane} onCheckedChange={setTylkoWybrane} />
            <FieldLabel htmlFor="tylko-wybrane" className="font-normal">Tylko wybrane</FieldLabel>
          </Field>
        </div>
        <ul className="flex max-h-[28rem] flex-col overflow-y-auto rounded-lg border">
          {widoczne.map((k) => (
            <li key={k.id} className="border-b last:border-b-0">
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50">
                <Checkbox checked={wybrane.has(k.id)} onCheckedChange={(x) => setWybrane((s) => { const n = new Set(s); if (x) n.add(k.id); else n.delete(k.id); return n; })} />
                <span className="flex min-w-0 flex-1 flex-col"><span>{k.nazwa}</span><span className="font-mono text-xs text-muted-foreground">{k.kod}</span></span>
                <span className="text-xs text-muted-foreground">{k.formy.map((f) => `${f.rodzaj} ${f.liczbaGodzin}`).join(", ")}</span>
              </label>
            </li>
          ))}
          {!widoczne.length ? <li className="px-3 py-6 text-center text-sm text-muted-foreground">Brak kursów spełniających kryteria</li> : null}
        </ul>
      </CardContent>
      <CardFooter className="justify-end">
        <Button disabled={trwa || !zmienione} onClick={() => wykonaj(() => zapiszKompetencje({ prowadzacyId: osoba.id, kursy: [...wybrane] }))}>
          {trwa ? <Spinner data-icon="inline-start" /> : null}Zapisz listę kursów
        </Button>
      </CardFooter>
    </Card>
  );
}
