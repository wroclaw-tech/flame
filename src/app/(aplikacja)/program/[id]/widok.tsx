"use client";

import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Potwierdz } from "@/components/app/potwierdz";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj } from "@/components/app/wybor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { FORMY, KOLEJNOSC_FORM, pasuje } from "@/lib/format";
import type { RodzajZajec } from "@/lib/typy";
import { usunKursZEtapu, usunPlanStudiow, zapiszKurs } from "@/server/akcje/program";
import type { KursPlanu, pobierzProgram } from "@/server/dane";

type Plan = NonNullable<Awaited<ReturnType<typeof pobierzProgram>>>;
type Edycja = { etap: number; kurs?: KursPlanu };

export function WidokPlanuStudiow({ plan }: { plan: Plan }) {
  const router = useRouter();
  const [szukane, setSzukane] = useState("");
  const [edycja, setEdycja] = useState<Edycja | null>(null);
  useLayoutEffect(() => () => setEdycja(null), []);

  const kolumny: Kolumna<KursPlanu>[] = [
    { id: "nazwa", nazwa: "Kurs", wartosc: (k) => k.nazwa, klasa: "min-w-56", komorka: (k) => <span className="flex flex-col font-medium"><span>{k.nazwa}{k.ogolny ? <Badge variant="outline" className="ml-2">ogólny</Badge> : null}</span><span className="font-mono text-xs font-normal text-muted-foreground">{k.kod}</span></span> },
    { id: "ects", nazwa: "ECTS", liczba: true, wartosc: (k) => k.ects },
    ...KOLEJNOSC_FORM.map((f): Kolumna<KursPlanu> => ({ id: f, nazwa: <abbr title={FORMY[f]} className="no-underline">{f}</abbr>, liczba: true, wartosc: (k) => k.formy.find((x) => x.rodzaj === f)?.liczbaGodzin ?? null, komorka: (k) => k.formy.find((x) => x.rodzaj === f)?.liczbaGodzin ?? "–" })),
    {
      id: "akcje", nazwa: <span className="sr-only">Akcje</span>, klasa: "w-20 text-right",
      komorka: (k) => (
        <span className="flex justify-end">
          <Button variant="ghost" size="icon-sm" aria-label={`Zmień kurs ${k.nazwa}`} onClick={() => setEdycja({ etap: k.etap, kurs: k })}><PencilIcon /></Button>
          <Potwierdz
            przycisk={<Button variant="ghost" size="icon-sm" aria-label={`Usuń kurs ${k.nazwa}`}><Trash2Icon /></Button>}
            tytul="Usunąć kurs z semestru?" opis={`${k.nazwa}, semestr ${k.etap}. Kursu używanego w planach powierzeń nie można usunąć.`} potwierdz="Usuń kurs" wariant="destructive"
            akcja={() => usunKursZEtapu({ planStudiowId: plan.id, etap: k.etap, kursId: k.id })}
          />
        </span>
      ),
    },
  ];

  return (
    <Strona
      tytul={`${plan.kierunek}, ${plan.stopien} stopień`}
      opis={`Studia ${plan.formaStudiow}, od ${plan.obowiazujeOd}. ${plan.nabory.length ? `Nabory: ${plan.nabory.length}` : "Bez naborów"}`}
      akcje={
        <>
          {plan.nabory.length ? null : (
            <Potwierdz przycisk={<Button variant="outline"><Trash2Icon data-icon="inline-start" />Usuń plan</Button>} tytul="Usunąć plan studiów?" opis="Plan nie ma jeszcze naborów. Znikną też jego semestry." potwierdz="Usuń plan" wariant="destructive" akcja={() => usunPlanStudiow({ id: plan.id })} poSukcesie={() => router.replace("/program")} />
          )}
          <Button onClick={() => setEdycja({ etap: plan.etapy[0] ?? 1 })}><PlusIcon data-icon="inline-start" />Dodaj kurs</Button>
        </>
      }
    >
      <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Nazwa albo kod kursu" />
      {plan.etapy.map((etap) => {
        const kursy = plan.kursy.filter((k) => k.etap === etap && pasuje(szukane, k.nazwa, k.kod));
        if (szukane && !kursy.length) return null;
        return (
          <section key={etap} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Semestr {etap} <span className="font-normal text-muted-foreground">({kursy.reduce((s, k) => s + k.ects, 0)} ECTS)</span></h2>
              <Button variant="ghost" size="sm" onClick={() => setEdycja({ etap })}><PlusIcon data-icon="inline-start" />Dodaj kurs</Button>
            </div>
            {kursy.length ? <Tabela kolumny={kolumny} wiersze={kursy} klucz={(k) => k.id} /> : <p className="rounded-xl border px-4 py-3 text-sm text-muted-foreground">Brak kursów</p>}
          </section>
        );
      })}
      <Dialog open={edycja !== null} onOpenChange={(o) => !o && setEdycja(null)}>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
          {edycja ? <FormularzKursu planId={plan.id} etapy={plan.etapy} edycja={edycja} poZapisie={() => setEdycja(null)} /> : null}
        </DialogContent>
      </Dialog>
    </Strona>
  );
}

function FormularzKursu({ planId, etapy, edycja, poZapisie }: { planId: number; etapy: number[]; edycja: Edycja; poZapisie: () => void }) {
  const { kurs } = edycja;
  const [etap, setEtap] = useState(String(edycja.etap));
  const [kod, setKod] = useState(kurs?.kod ?? "");
  const [nazwa, setNazwa] = useState(kurs?.nazwa ?? "");
  const [ects, setEcts] = useState(String(kurs?.ects ?? ""));
  const [ogolny, setOgolny] = useState(kurs?.ogolny ?? false);
  const [formy, setFormy] = useState<Partial<Record<RodzajZajec, string>>>(() => Object.fromEntries((kurs?.formy ?? []).map((f) => [f.rodzaj, String(f.liczbaGodzin)])));
  const [trwa, wykonaj] = useAkcja();
  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        wykonaj(
          () =>
            zapiszKurs({
              planStudiowId: planId, etap: Number(etap), kursId: kurs?.id, kod, nazwa, punktyEcts: Number(ects), ogolny,
              formy: KOLEJNOSC_FORM.filter((f) => Number(formy[f]) !== 0 && formy[f]).map((rodzaj) => ({ rodzaj, liczbaGodzin: Number(formy[rodzaj]) })),
            }),
          poZapisie,
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>{kurs ? "Zmień kurs" : "Dodaj kurs"}</DialogTitle>
        <DialogDescription>{kurs ? "Zmiana obejmie wszystkie plany studiów z tym kursem." : "Jeśli kod już istnieje, kurs zostanie dołączony do semestru."}</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <Field><FieldLabel htmlFor="nazwa">Nazwa</FieldLabel><Input id="nazwa" required value={nazwa} onChange={(e) => setNazwa(e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_5rem_6rem]">
          <Field><FieldLabel htmlFor="kod">Kod</FieldLabel><Input id="kod" required value={kod} onChange={(e) => setKod(e.target.value)} /></Field>
          <Field><FieldLabel htmlFor="ects">ECTS</FieldLabel><Input id="ects" type="number" min={0} max={60} required value={ects} onChange={(e) => setEcts(e.target.value)} /></Field>
          <Field><FieldLabel htmlFor="etap">Semestr</FieldLabel><Input id="etap" type="number" min={1} max={etapy.length} required disabled={Boolean(kurs)} value={etap} onChange={(e) => setEtap(e.target.value)} /></Field>
        </div>
        <FieldSet>
          <FieldLegend variant="label">Godziny na grupę</FieldLegend>
          <div className="grid grid-cols-5 gap-2">
            {KOLEJNOSC_FORM.map((f) => (
              <Field key={f}><FieldLabel htmlFor={`f-${f}`} title={FORMY[f]}>{f}</FieldLabel><Input id={`f-${f}`} inputMode="numeric" placeholder="–" value={formy[f] ?? ""} onChange={(e) => setFormy((s) => ({ ...s, [f]: e.target.value }))} /></Field>
            ))}
          </div>
          <FieldDescription>W wykład, C ćwiczenia, L laboratorium, P projekt, S seminarium. Puste pole oznacza brak formy.</FieldDescription>
        </FieldSet>
        <Field orientation="horizontal">
          <Switch id="ogolny" checked={ogolny} onCheckedChange={setOgolny} />
          <div className="flex flex-col"><FieldLabel htmlFor="ogolny">Kurs ogólnouczelniany</FieldLabel><FieldDescription>Grupa wykładowa liczy wtedy 70 osób zamiast 30 (RB3).</FieldDescription></div>
        </Field>
      </FieldGroup>
      <DialogFooter><Button type="submit" disabled={trwa}>{trwa ? <Spinner data-icon="inline-start" /> : null}Zapisz kurs</Button></DialogFooter>
    </form>
  );
}
