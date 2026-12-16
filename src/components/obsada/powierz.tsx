"use client";

import { CheckIcon } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { StanPensum } from "@/components/app/stan";
import { Szukaj } from "@/components/app/wybor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { FORMY, h, odmiana, osoba as nazwa, pasuje } from "@/lib/format";
import { preferencjaOsoby, razem, type Indeks } from "@/lib/indeks";
import { nieobsadzone, procentPensum, stanPensum } from "@/lib/pensum";
import type { Pozycja } from "@/lib/typy";
import { cn } from "@/lib/utils";
import { powierzGodziny } from "@/server/akcje/obsada";
import { Ostrzezenia } from "./ostrzezenia";

type Props = { indeks: Indeks; pozycja: Pozycja | null; onZamknij: () => void };

export function DialogPowierz({ indeks, pozycja, onZamknij }: Props) {
  // Next zachowuje stan ukrytych widoków, a okno nie może wrócić po nawigacji.
  useLayoutEffect(() => onZamknij, [onZamknij]);
  return (
    <Dialog open={pozycja !== null} onOpenChange={(o) => !o && onZamknij()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        {pozycja ? <Formularz key={pozycja.id} indeks={indeks} pozycja={pozycja} onZamknij={onZamknij} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Formularz({ indeks, pozycja, onZamknij }: Props & { pozycja: Pozycja }) {
  const wolne = nieobsadzone(pozycja);
  const [osobaId, setOsobaId] = useState<number | null>(null);
  const [tekst, setTekst] = useState(String(Math.min(wolne, pozycja.godzinyGrupy)));
  const [szukane, setSzukane] = useState("");
  const [sprawdzone, setSprawdzone] = useState(false);
  const [trwa, wykonaj] = useAkcja();

  const godziny = Number(tekst);
  const zleGodziny = !Number.isInteger(godziny) || godziny < 1 || godziny > wolne;
  const wybrana = osobaId ? indeks.osoby.get(osobaId) : undefined;
  const przed = osobaId ? razem(indeks, osobaId) : 0;
  const po = przed + (zleGodziny ? 0 : godziny);
  const juzMa = pozycja.powierzenia.filter((p) => p.prowadzacyId === osobaId).reduce((s, p) => s + p.godziny, 0);
  const zablokowane = wybrana?.rozliczenie ? po > wybrana.rozliczenie.limit : false;

  const kandydaci = (indeks.obsada.kompetencje[pozycja.kursId] ?? [])
    .map((id) => indeks.osoby.get(id)!)
    .filter((o) => o && pasuje(szukane, nazwa(o), o.katedra))
    .map((o) => ({
      osoba: o,
      preferencja: preferencjaOsoby(indeks, o.id, pozycja),
      godziny: razem(indeks, o.id),
      wolne: o.rozliczenie ? o.rozliczenie.pensum - razem(indeks, o.id) : -Infinity,
    }))
    .sort((a, b) => Number(Boolean(b.preferencja)) - Number(Boolean(a.preferencja)) || b.wolne - a.wolne);

  const zapisz = () => {
    setSprawdzone(true);
    if (!osobaId || zleGodziny || zablokowane) return;
    wykonaj(
      () => powierzGodziny({ zapotrzebowanieId: pozycja.id, zmiany: [{ prowadzacyId: osobaId, godziny: juzMa + godziny, bylo: juzMa }] }),
      onZamknij,
    );
  };

  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); zapisz(); }}>
      <DialogHeader>
        <DialogTitle>Powierz zajęcia</DialogTitle>
        <DialogDescription>
          {pozycja.kurs}, {FORMY[pozycja.forma]}. Do powierzenia {h(wolne)} ({odmiana(pozycja.grupy, "grupa", "grupy", "grup")} po {h(pozycja.godzinyGrupy)}).
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <Field data-invalid={sprawdzone && !osobaId}>
          <FieldLabel>Prowadzący</FieldLabel>
          <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Szukaj prowadzącego" />
          {kandydaci.length ? (
            <div role="radiogroup" aria-label="Prowadzący" className="flex max-h-60 flex-col overflow-y-auto rounded-lg border p-1">
              {kandydaci.map(({ osoba, preferencja, godziny: g }) => (
                <button
                  key={osoba.id}
                  type="button"
                  role="radio"
                  aria-checked={osobaId === osoba.id}
                  onClick={() => setOsobaId(osoba.id)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                    osobaId === osoba.id && "bg-muted",
                  )}
                >
                  <CheckIcon className={cn("size-4 shrink-0 text-primary", osobaId !== osoba.id && "invisible")} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{nazwa(osoba)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {osoba.rozliczenie ? `${g} z ${h(osoba.rozliczenie.pensum)} pensum (${procentPensum(osoba.rozliczenie, g)}%)` : `${h(g)}, bez pensum`}
                    </span>
                  </span>
                  {preferencja ? <Badge variant="secondary">{preferencja}</Badge> : null}
                  <StanPensum stan={stanPensum(osoba.rozliczenie, g)} />
                </button>
              ))}
            </div>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>Brak osób</EmptyTitle>
                <EmptyDescription>
                  {szukane ? "Nikt z uprawnionych do tego kursu nie pasuje do wyszukiwania." : "Nikt nie ma tego kursu na liście. Dodaj go w danych prowadzącego."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {sprawdzone && !osobaId ? <FieldError>Wybierz prowadzącego z listy</FieldError> : null}
        </Field>
        <Field data-invalid={sprawdzone && zleGodziny}>
          <FieldLabel htmlFor="godziny">Liczba godzin</FieldLabel>
          <div className="flex flex-wrap items-center gap-2">
            <Input id="godziny" inputMode="numeric" className="w-28" value={tekst} onChange={(e) => setTekst(e.target.value)} aria-invalid={sprawdzone && zleGodziny} />
            {wolne > pozycja.godzinyGrupy ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setTekst(String(wolne))}>
                Całość ({h(wolne)})
              </Button>
            ) : null}
            <Button type="button" variant="outline" size="sm" onClick={() => setTekst(String(Math.min(wolne, pozycja.godzinyGrupy)))}>
              Jedna grupa
            </Button>
          </div>
          {sprawdzone && zleGodziny ? (
            <FieldError>Liczba godzin musi być liczbą całkowitą od 1 do {wolne}</FieldError>
          ) : (
            <FieldDescription>Możesz podać także część grupy.</FieldDescription>
          )}
        </Field>
        {wybrana ? (
          <div className="flex flex-col gap-3" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
              <span className="text-muted-foreground">W roku akademickim po zmianie</span>
              <span className="flex items-center gap-2 tabular-nums">
                {przed} → <strong>{h(po)}</strong>
                <StanPensum stan={stanPensum(wybrana.rozliczenie, po)} />
              </span>
            </div>
            <Ostrzezenia indeks={indeks} osoba={wybrana} przed={przed} po={po} />
          </div>
        ) : null}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onZamknij}>Anuluj</Button>
        <Button type="submit" disabled={trwa || zablokowane}>
          {trwa ? <Spinner data-icon="inline-start" /> : null}
          Powierz zajęcia
        </Button>
      </DialogFooter>
    </form>
  );
}
