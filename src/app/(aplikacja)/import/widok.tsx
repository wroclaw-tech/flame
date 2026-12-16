"use client";

import { CircleCheckIcon, CircleXIcon, DownloadIcon, FileSpreadsheetIcon, UploadIcon } from "lucide-react";
import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Strona } from "@/components/app/strona";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import type { Semestr } from "@/lib/typy";
import { importujPlik } from "@/server/akcje/import";
import type { Raport } from "@/server/import";

export function WidokImportu({ semestr }: { semestr: Semestr }) {
  const [plik, setPlik] = useState<File | null>(null);
  const [raport, setRaport] = useState<Raport | null>(null);
  const [trwa, wykonaj] = useAkcja();
  const wyslij = (zapisz: boolean) => {
    if (!plik) return;
    const dane = new FormData();
    dane.set("plik", plik);
    dane.set("rokId", String(semestr.rokId));
    if (zapisz) dane.set("zapisz", "1");
    wykonaj(() => importujPlik(dane), setRaport);
  };
  const gotowy = raport && !raport.bledy.length && !raport.zapisano;

  return (
    <Strona tytul="Import i eksport" opis={`Rok akademicki ${semestr.rok}`}>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Importuj z Excela</CardTitle>
            <CardDescription>Program studiów i prowadzący. Istniejące dane zostaną uzupełnione, nic nie zniknie.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="plik">Plik XLSX</FieldLabel>
              <Input id="plik" type="file" accept=".xlsx,.xlsm" onChange={(e) => { setPlik(e.target.files?.[0] ?? null); setRaport(null); }} />
              <FieldDescription>Najwyżej 8 MB. Użyj szablonu, aby kolumny się zgadzały.</FieldDescription>
            </Field>
            {raport ? (
              <Alert variant={raport.bledy.length ? "destructive" : "default"}>
                {raport.bledy.length ? <CircleXIcon /> : <CircleCheckIcon />}
                <AlertTitle>{raport.zapisano ? "Dane zostały zaimportowane" : raport.bledy.length ? `Popraw błędy w pliku: ${raport.bledy.length}` : "Plik jest poprawny"}</AlertTitle>
                <AlertDescription>
                  {raport.bledy.length ? (
                    <ul className="max-h-64 overflow-y-auto">
                      {raport.bledy.map((b, i) => <li key={i}>{b.arkusz}, wiersz {b.wiersz}: {b.tekst}</li>)}
                    </ul>
                  ) : `Kierunki: ${raport.kierunki}, plany studiów: ${raport.plany}, kursy: ${raport.kursy}, prowadzący: ${raport.prowadzacy}.`}
                </AlertDescription>
              </Alert>
            ) : null}
          </CardContent>
          <CardFooter className="flex-wrap justify-between gap-2">
            <Button variant="outline" nativeButton={false} render={<a href="/api/eksport/szablon" download />}><DownloadIcon data-icon="inline-start" />Pobierz szablon</Button>
            <Button disabled={!plik || trwa || raport?.zapisano} onClick={() => wyslij(Boolean(gotowy))}>
              {trwa ? <Spinner data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}{gotowy ? "Importuj dane" : "Sprawdź plik"}
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Pobierz do Excela</CardTitle>
            <CardDescription>Pliki zawierają dane osobowe. Nie udostępniaj ich poza wydziałem.</CardDescription>
          </CardHeader>
          <CardContent>
            <ItemGroup className="gap-2">
              {[
                { href: `/api/eksport/arkusz?semestr=${semestr.id}`, nazwa: "Arkusz obsady", opis: `Cały rok ${semestr.rok} z formułami, w układzie dawnego Excela` },
                { href: `/api/eksport/karty?semestr=${semestr.id}`, nazwa: "Karty powierzeń", opis: `Osobny plik dla każdego prowadzącego, semestr ${semestr.oznaczenie}` },
              ].map((x) => (
                <Item key={x.href} variant="outline">
                  <ItemMedia variant="icon"><FileSpreadsheetIcon /></ItemMedia>
                  <ItemContent><ItemTitle>{x.nazwa}</ItemTitle><ItemDescription>{x.opis}</ItemDescription></ItemContent>
                  <ItemActions><Button variant="outline" size="sm" nativeButton={false} render={<a href={x.href} download />}><DownloadIcon data-icon="inline-start" />Pobierz</Button></ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </CardContent>
        </Card>
      </div>
    </Strona>
  );
}
