"use client";

import { CircleCheckIcon, InfoIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { PensumRoku } from "@/components/app/pensum-roku";
import { StanPropozycji } from "@/components/app/stan";
import { Wybor } from "@/components/app/wybor";
import { PozycjePropozycji, Uwagi } from "@/components/obsada/propozycja";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { data, FORMY, h, ZADANIA } from "@/lib/format";
import type { ZadanieZmiany } from "@/lib/typy";
import { odpowiedzNaPropozycje } from "@/server/akcje/propozycje";
import type { PublicznaPropozycja } from "@/server/publiczna";

export function Odpowiedz({ token, dane }: { token: string; dane: PublicznaPropozycja }) {
  const { propozycja: p, rozliczenie: r, stan } = dane;
  const [tryb, setTryb] = useState<"podglad" | "uwagi">("podglad");
  const [zgoda, setZgoda] = useState(false);
  const [uwagi, setUwagi] = useState<Record<number, ZadanieZmiany>>({});
  const [tresc, setTresc] = useState("");
  const [sprawdzone, setSprawdzone] = useState(false);
  const [trwa, wykonaj] = useAkcja();

  const wymagaZgody = Boolean(r?.zgoda);
  const brakPozycji = !Object.keys(uwagi).length;
  const zlaTresc = tresc.trim().length < 10 || tresc.trim().length > 2000;

  const akceptuj = () => {
    setSprawdzone(true);
    if (wymagaZgody && !zgoda) return;
    wykonaj(() => odpowiedzNaPropozycje({ token, rodzaj: "zgoda", zgoda }));
  };
  const wyslijUwagi = () => {
    setSprawdzone(true);
    if (brakPozycji || zlaTresc) return;
    wykonaj(() => odpowiedzNaPropozycje({ token, rodzaj: "uwagi", tresc, uwagi: Object.entries(uwagi).map(([id, zadanie]) => ({ pozycjaId: Number(id), zadanie })) }), () => setTryb("podglad"));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle><h1>Propozycja powierzenia zajęć</h1></CardTitle>
        <CardDescription>{dane.osoba}, semestr {dane.semestr}, wersja {p.numer}. {dane.wydzial}.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {stan === "otwarta" ? (
          <Alert><InfoIcon /><AlertTitle>Prosimy o odpowiedź do {data(p.termin)}</AlertTitle><AlertDescription>{wymagaZgody ? "Potrzebna jest wyraźna zgoda. Brak odpowiedzi nie oznacza akceptacji." : "Brak odpowiedzi w terminie oznacza zgodę."}</AlertDescription></Alert>
        ) : stan === "nowsza" ? (
          <Alert><InfoIcon /><AlertTitle>Istnieje nowsza wersja propozycji</AlertTitle><AlertDescription>Odpowiedz na nią przez odnośnik z najnowszej wiadomości.</AlertDescription></Alert>
        ) : stan === "poTerminie" ? (
          <Alert><TriangleAlertIcon /><AlertTitle>Termin odpowiedzi upłynął {data(p.termin)}</AlertTitle><AlertDescription>{wymagaZgody ? "Obciążenie wymaga pisemnej zgody, dlatego propozycja nie została zaakceptowana. Skontaktuj się z dziekanatem." : "Propozycja zostanie uznana za zaakceptowaną milcząco."}</AlertDescription></Alert>
        ) : p.status === "zaakceptowanaMilczaco" ? (
          <Alert><CircleCheckIcon /><AlertTitle>Termin odpowiedzi upłynął {data(p.termin)}. Propozycja została zaakceptowana milcząco</AlertTitle></Alert>
        ) : (
          <Alert><CircleCheckIcon /><AlertTitle>Odpowiedź została zapisana</AlertTitle><AlertDescription className="flex items-center gap-2">Status: <StanPropozycji status={p.status} /></AlertDescription></Alert>
        )}
        {p.informacja ? <p className="rounded-lg bg-muted px-3 py-2 text-sm">{p.informacja}</p> : null}

        {r ? <PensumRoku rok={dane.rok} r={r} /> : null}

        {tryb === "podglad" || stan !== "otwarta" ? (
          <>
            <PozycjePropozycji pozycje={p.pozycje} uwagi={p.odpowiedzi.flatMap((o) => o.uwagi)} />
            {p.odpowiedzi.map((o) => <Uwagi key={o.id} odpowiedz={o} />)}
            {stan === "otwarta" && wymagaZgody ? (
              <Field orientation="horizontal" data-invalid={sprawdzone && !zgoda}>
                <Checkbox id="zgoda" checked={zgoda} onCheckedChange={(x) => setZgoda(x === true)} aria-invalid={sprawdzone && !zgoda} />
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="zgoda">Zgadzam się na obciążenie powyżej {r!.prog}% pensum</FieldLabel>
                  <FieldDescription>Łącznie {h(r!.razem)} w roku {dane.rok}, próg wynosi {h(r!.progGodzin)}.</FieldDescription>
                  {sprawdzone && !zgoda ? <FieldError>Aby zaakceptować propozycję, potwierdź zgodę na obciążenie powyżej {r!.prog}% pensum</FieldError> : null}
                </div>
              </Field>
            ) : null}
          </>
        ) : (
          <FieldGroup className="gap-5">
            <FieldSet>
              <FieldLegend variant="label">Których pozycji dotyczą uwagi?</FieldLegend>
              {p.pozycje.map((x) => (
                <div key={x.id} className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2">
                  <Checkbox id={`p-${x.id}`} checked={x.id in uwagi} onCheckedChange={(tak) => setUwagi((s) => { const { [x.id]: _, ...reszta } = s; return tak ? { ...reszta, [x.id]: "rezygnacja" } : reszta; })} />
                  <FieldLabel htmlFor={`p-${x.id}`} className="min-w-40 flex-1 flex-col items-start gap-0 font-normal"><span>{x.kurs}</span><span className="text-xs text-muted-foreground">{FORMY[x.forma]}, {h(x.godziny)}</span></FieldLabel>
                  {x.id in uwagi ? <Wybor etykieta={`Uwaga: ${x.kurs}`} opcje={ZADANIA} wartosc={uwagi[x.id]!} onZmiana={(z) => setUwagi((s) => ({ ...s, [x.id]: z }))} /> : null}
                </div>
              ))}
              {sprawdzone && brakPozycji ? <FieldError>Wskaż co najmniej jedną pozycję, której dotyczą uwagi</FieldError> : null}
            </FieldSet>
            <Field data-invalid={sprawdzone && zlaTresc}>
              <FieldLabel htmlFor="tresc">Opis uwag</FieldLabel>
              <Textarea id="tresc" rows={5} maxLength={2000} value={tresc} onChange={(e) => setTresc(e.target.value)} aria-invalid={sprawdzone && zlaTresc} />
              {sprawdzone && zlaTresc ? <FieldError>Opisz uwagi (10–2000 znaków)</FieldError> : <FieldDescription>{tresc.trim().length} z 2000 znaków</FieldDescription>}
            </Field>
          </FieldGroup>
        )}
      </CardContent>
      {stan === "otwarta" ? (
        <CardFooter className="flex-wrap justify-end gap-2">
          {tryb === "podglad" ? (
            <>
              <Button variant="outline" onClick={() => { setSprawdzone(false); setTryb("uwagi"); }}>Zgłoś uwagi</Button>
              <Button disabled={trwa} onClick={akceptuj}>{trwa ? <Spinner data-icon="inline-start" /> : null}Zaakceptuj propozycję</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => { setSprawdzone(false); setTryb("podglad"); }}>Wróć</Button>
              <Button disabled={trwa} onClick={wyslijUwagi}>{trwa ? <Spinner data-icon="inline-start" /> : null}Wyślij uwagi</Button>
            </>
          )}
        </CardFooter>
      ) : null}
    </Card>
  );
}
