"use client";

import { LightbulbIcon, MessageSquareCheckIcon, ScanTextIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { StanPensum } from "@/components/app/stan";
import { Strona } from "@/components/app/strona";
import { WyborZListy } from "@/components/app/wybor";
import { Ostrzezenia } from "@/components/obsada/ostrzezenia";
import { Uwagi } from "@/components/obsada/propozycja";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { h, nazwaPlanu, osoba as nazwa, RODZAJE_ODPOWIEDZI, ZADANIA } from "@/lib/format";
import { preferencjaOsoby, razem, zbudujIndeks, type Indeks } from "@/lib/indeks";
import { nieobsadzone, stanPensum } from "@/lib/pensum";
import type { Obsada, Pozycja, Semestr } from "@/lib/typy";
import { cn } from "@/lib/utils";
import { rozwiazUwagi } from "@/server/akcje/propozycje";
import type { PelnaPropozycja } from "@/server/propozycje";

export function WidokUwag({ obsada, semestr, propozycje, termin, minTermin }: { obsada: Obsada; semestr: Semestr; propozycje: PelnaPropozycja[]; termin: string; minTermin: string }) {
  const indeks = zbudujIndeks(obsada);
  const [wybranaId, setWybranaId] = useState<number | null>(null);
  const wybrana = propozycje.find((p) => p.id === wybranaId) ?? propozycje[0];
  return (
    <Strona tytul="Uwagi do rozwiązania" opis={`Semestr ${semestr.oznaczenie}. Nierozwiązane: ${propozycje.length}`}>
      {wybrana ? (
        <div className="grid items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <nav aria-label="Uwagi" className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-xl border p-1 lg:sticky lg:top-18 lg:max-h-[calc(100svh-7rem)]">
            {propozycje.map((p) => {
              const o = p.odpowiedzi[0];
              return (
                <button key={p.id} type="button" aria-current={p.id === wybrana.id} onClick={() => setWybranaId(p.id)} className={cn("flex shrink-0 cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50", p.id === wybrana.id && "bg-muted")}>
                  <span className="font-medium">{nazwa(indeks.osoby.get(p.prowadzacyId)!)}</span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{o?.tresc}</span>
                </button>
              );
            })}
          </nav>
          <Rozwiazanie key={wybrana.id} indeks={indeks} propozycja={wybrana} termin={termin} minTermin={minTermin} />
        </div>
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><MessageSquareCheckIcon /></EmptyMedia>
            <EmptyTitle>Nie ma uwag do rozwiązania</EmptyTitle>
            <EmptyDescription>Nowe uwagi prowadzących pojawią się tutaj.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </Strona>
  );
}

type Plan = { godziny: string; nastepca: number | null };

function Rozwiazanie({ indeks, propozycja, termin: domyslnyTermin, minTermin }: { indeks: Indeks; propozycja: PelnaPropozycja; termin: string; minTermin: string }) {
  const osoba = indeks.osoby.get(propozycja.prowadzacyId)!;
  const odpowiedz = propozycja.odpowiedzi.find((o) => !o.rozwiazanie)!;
  const mojePozycje = propozycja.pozycje
    .map((x) => {
      const pozycja =
        indeks.obsada.pozycje.find((p) => p.powierzenia.some((y) => y.id === x.powierzenieId && y.prowadzacyId === osoba.id)) ??
        indeks.obsada.pozycje.find((p) => p.kod === x.kod && p.forma === x.forma && p.powierzenia.some((y) => y.prowadzacyId === osoba.id));
      return { x, pozycja, uwaga: odpowiedz.uwagi.find((u) => u.pozycjaId === x.id), sugerowana: odpowiedz.analiza?.pozycje.includes(x.id) ?? false };
    })
    .sort((a, b) => Number(Boolean(b.uwaga)) - Number(Boolean(a.uwaga)));

  const [sposob, setSposob] = useState<"zmianaPowierzen" | "odrzucenie">("zmianaPowierzen");
  const [uzasadnienie, setUzasadnienie] = useState("");
  const [termin, setTermin] = useState(domyslnyTermin);
  const [plany, setPlany] = useState<Record<number, Plan>>(() =>
    Object.fromEntries(
      mojePozycje.filter((m) => m.pozycja).map((m) => [m.x.id, { godziny: m.uwaga?.zadanie === "rezygnacja" ? "0" : String(obecne(m.pozycja!, osoba.id)), nastepca: null }]),
    ),
  );
  const [trwa, wykonaj] = useAkcja();

  const zmiany = mojePozycje.flatMap(({ x, pozycja }) => {
    const plan = plany[x.id];
    if (!pozycja || !plan) return [];
    const teraz = obecne(pozycja, osoba.id);
    const nowe = Number(plan.godziny);
    const zwolnione = teraz - nowe;
    if (!Number.isInteger(nowe) || nowe < 0 || !zwolnione) return [];
    return [{
      pozycja,
      zmiany: [
        { prowadzacyId: osoba.id, godziny: nowe },
        ...(plan.nastepca && zwolnione > 0 ? [{ prowadzacyId: plan.nastepca, godziny: obecne(pozycja, plan.nastepca) + zwolnione }] : []),
      ],
      roznica: -zwolnione,
    }];
  });
  const po = razem(indeks, osoba.id) + zmiany.reduce((s, z) => s + z.roznica, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{nazwa(osoba)}</CardTitle>
        <CardDescription>Wersja {propozycja.numer} propozycji, w roku {h(razem(indeks, osoba.id))}{osoba.rozliczenie ? ` przy pensum ${h(osoba.rozliczenie.pensum)}` : ""}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Uwagi odpowiedz={odpowiedz} />
        {odpowiedz.analiza ? (
          <Alert className="border-dashed">
            <ScanTextIcon />
            <AlertTitle>Automatyczna analiza: {RODZAJE_ODPOWIEDZI[odpowiedz.analiza.rodzaj]} ({Math.round(odpowiedz.analiza.pewnosc * 100)}%)</AlertTitle>
            <AlertDescription>
              {odpowiedz.analiza.pozycje.length ? "Wskazane pozycje są oznaczone poniżej. " : ""}
              To tylko sugestia{odpowiedz.analiza.wymagaWeryfikacji ? ", sprawdź ją z treścią uwag" : ""}. Decyzja należy do Ciebie.
            </AlertDescription>
          </Alert>
        ) : null}

        <ToggleGroup variant="outline" value={[sposob]} onValueChange={(w) => w[0] && setSposob(w[0] as typeof sposob)}>
          <ToggleGroupItem value="zmianaPowierzen">Zmień powierzenia</ToggleGroupItem>
          <ToggleGroupItem value="odrzucenie">Odrzuć uwagi</ToggleGroupItem>
        </ToggleGroup>

        {sposob === "zmianaPowierzen" ? (
          <div className="flex flex-col gap-2">
            {mojePozycje.map(({ x, pozycja, uwaga, sugerowana }) => {
              if (!pozycja) return <div key={x.id} className="rounded-lg border px-3 py-2 text-sm text-muted-foreground">{x.kurs} ({x.forma}): powierzenie już usunięto</div>;
              const plan = plany[x.id]!;
              const teraz = obecne(pozycja, osoba.id);
              const zwolnione = teraz - Number(plan.godziny);
              const nastepcy = kandydaci(indeks, pozycja, osoba.id, Math.max(zwolnione, 0));
              const ustaw = (z: Partial<Plan>) => setPlany((s) => ({ ...s, [x.id]: { ...plan, ...z } }));
              const nastepca = plan.nastepca ? indeks.osoby.get(plan.nastepca) : undefined;
              return (
                <div key={x.id} className={cn("flex flex-col gap-3 rounded-lg border p-3", uwaga && "border-primary/50")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex min-w-48 flex-1 flex-col text-sm">
                      <Link href={`/plany/${pozycja.planId}`} className="font-medium hover:underline">{x.kurs} ({x.forma})</Link>
                      <span className="text-xs text-muted-foreground">{nazwaPlanu(indeks.plany.get(pozycja.planId)!)}{nieobsadzone(pozycja) ? `, wolne ${h(nieobsadzone(pozycja))}` : ""}</span>
                    </span>
                    {uwaga ? <Badge>{ZADANIA[uwaga.zadanie]}</Badge> : null}
                    {sugerowana ? <Badge variant="outline"><ScanTextIcon />z analizy</Badge> : null}
                    <label className="flex items-center gap-2 text-sm tabular-nums">
                      {teraz} →
                      <Input inputMode="numeric" className="w-20 text-right" value={plan.godziny} aria-label={`Nowa liczba godzin: ${x.kurs} ${x.forma}`} onChange={(e) => ustaw({ godziny: e.target.value })} />h
                    </label>
                  </div>
                  {zwolnione > 0 ? (
                    <div className="flex flex-col gap-2">
                      <Field>
                        <FieldLabel htmlFor={`n-${x.id}`}>Kto przejmie {h(zwolnione)}?</FieldLabel>
                        <WyborZListy id={`n-${x.id}`} placeholder="Nikt, zostaw nieobsadzone" wartosc={plan.nastepca} onZmiana={(id) => ustaw({ nastepca: id })}
                          opcje={nastepcy.map((k) => ({ value: k.osoba.id, label: nazwa(k.osoba), opis: k.opis }))} />
                      </Field>
                      {!plan.nastepca && nastepcy[0]?.polecany ? (
                        <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                          <LightbulbIcon className="size-4 text-primary" />Podpowiedź: {nastepcy.filter((k) => k.polecany).slice(0, 3).map((k) => (
                            <Button key={k.osoba.id} size="xs" variant="outline" onClick={() => ustaw({ nastepca: k.osoba.id })}>{nazwa(k.osoba)}</Button>
                          ))}
                        </p>
                      ) : null}
                      {nastepca ? <Ostrzezenia indeks={indeks} osoba={nastepca} przed={razem(indeks, nastepca.id)} po={razem(indeks, nastepca.id) + zwolnione} /> : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm tabular-nums">
              <span className="text-muted-foreground">{nazwa(osoba)} w roku po zmianie</span>
              <span className="flex items-center gap-2">{razem(indeks, osoba.id)} → <strong>{h(po)}</strong><StanPensum stan={stanPensum(osoba.rozliczenie, po)} /></span>
            </div>
          </div>
        ) : null}

        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel htmlFor="uzasadnienie">{sposob === "odrzucenie" ? "Uzasadnienie" : "Wiadomość dla prowadzącego (opcjonalnie)"}</FieldLabel>
            <Textarea id="uzasadnienie" value={uzasadnienie} onChange={(e) => setUzasadnienie(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="termin-uwagi">Termin odpowiedzi na nową wersję</FieldLabel>
            <Input id="termin-uwagi" type="date" className="w-44" min={minTermin} value={termin} onChange={(e) => setTermin(e.target.value)} />
            <FieldDescription>Prowadzący dostanie nową wersję propozycji do akceptacji (RB9).</FieldDescription>
          </Field>
        </FieldGroup>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button
          variant={sposob === "odrzucenie" ? "destructive" : "default"}
          disabled={trwa || (sposob === "odrzucenie" ? uzasadnienie.trim().length < 10 : !zmiany.length && !propozycja.nieaktualna)}
          onClick={() =>
            wykonaj(() =>
              rozwiazUwagi({
                odpowiedzId: odpowiedz.id,
                sposob,
                uzasadnienie,
                termin,
                zmiany: sposob === "odrzucenie" ? [] : scal(zmiany),
              }),
            )
          }
        >
          {trwa ? <Spinner data-icon="inline-start" /> : null}
          {sposob === "odrzucenie" ? "Odrzuć uwagi i wyślij odpowiedź" : "Zapisz zmiany i wyślij nową wersję"}
        </Button>
      </CardFooter>
    </Card>
  );
}

const obecne = (p: Pozycja, osobaId: number) => p.powierzenia.reduce((s, x) => (x.prowadzacyId === osobaId ? s + x.godziny : s), 0);

const scal = (zmiany: { pozycja: Pozycja; zmiany: { prowadzacyId: number; godziny: number }[] }[]) =>
  zmiany.map((z) => ({ zapotrzebowanieId: z.pozycja.id, zmiany: z.zmiany }));

function kandydaci(indeks: Indeks, pozycja: Pozycja, oprocz: number, godziny: number) {
  return (indeks.obsada.kompetencje[pozycja.kursId] ?? [])
    .filter((id) => id !== oprocz)
    .map((id) => indeks.osoby.get(id)!)
    .filter(Boolean)
    .map((osoba) => {
      const teraz = razem(indeks, osoba.id);
      const preferencja = preferencjaOsoby(indeks, osoba.id, pozycja);
      const wolne = osoba.rozliczenie ? osoba.rozliczenie.pensum - teraz : 0;
      return {
        osoba,
        wolne,
        preferencja,
        polecany: Boolean(osoba.rozliczenie) && (wolne > 0 || (preferencja !== null && teraz + godziny <= osoba.rozliczenie!.progGodzin)),
        opis: [osoba.rozliczenie ? `${teraz} z ${h(osoba.rozliczenie.pensum)} pensum` : `${h(teraz)}, bez pensum`, preferencja].filter(Boolean).join(", "),
      };
    })
    .sort((a, b) => Number(b.polecany) - Number(a.polecany) || Number(Boolean(b.preferencja)) - Number(Boolean(a.preferencja)) || b.wolne - a.wolne);
}
