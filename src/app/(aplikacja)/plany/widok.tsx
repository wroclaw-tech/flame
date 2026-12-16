"use client";

import { CalendarPlusIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Potwierdz } from "@/components/app/potwierdz";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, WyborZListy } from "@/components/app/wybor";
import { PrzydzialAutomatyczny } from "@/components/obsada/automat";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { data, nazwaPlanu, pasuje } from "@/lib/format";
import { zbudujIndeks } from "@/lib/indeks";
import { godzinyPozycji, obsadzone } from "@/lib/pensum";
import type { Obsada, Plan, Semestr } from "@/lib/typy";
import { przygotujNastepnyRok, utworzInstancje, utworzPlan } from "@/server/akcje/plany";
import type { Nabor, ProgramDoNaboru } from "@/server/kalendarz";

type Wiersz = Plan & { suma: number; gotowe: number };

export function WidokPlanow({ obsada, semestr, semestry, programy, nabory }: {
  obsada: Obsada;
  semestr: Semestr;
  semestry: Semestr[];
  programy: ProgramDoNaboru[];
  nabory: Nabor[];
}) {
  const router = useRouter();
  const [szukane, setSzukane] = useState("");
  const indeks = zbudujIndeks(obsada);
  const plany: Wiersz[] = obsada.plany
    .filter((p) => p.semestrId === semestr.id)
    .map((p) => {
      const pozycje = obsada.pozycje.filter((x) => x.planId === p.id);
      return { ...p, suma: pozycje.reduce((s, x) => s + godzinyPozycji(x), 0), gotowe: pozycje.reduce((s, x) => s + obsadzone(x), 0) };
    });
  const widoczne = plany.filter((p) => pasuje(szukane, nazwaPlanu(p), p.kierunek, p.nabor));

  const kolumny: Kolumna<Wiersz>[] = [
    {
      id: "nazwa",
      nazwa: "Plan",
      wartosc: nazwaPlanu,
      klasa: "min-w-56",
      komorka: (p) => (
        <Link href={`/plany/${p.id}`} className="flex flex-col font-medium hover:underline">
          {nazwaPlanu(p)}
          <span className="text-xs font-normal text-muted-foreground">{p.kierunek}, {p.formaStudiow}</span>
        </Link>
      ),
    },
    { id: "suma", nazwa: "Godziny", liczba: true, wartosc: (p) => p.suma },
    { id: "gotowe", nazwa: "Obsadzone", liczba: true, wartosc: (p) => p.gotowe },
    { id: "brak", nazwa: "Brak", liczba: true, wartosc: (p) => p.suma - p.gotowe, komorka: (p) => (p.suma - p.gotowe ? <span className="text-warning">{p.suma - p.gotowe}</span> : "–") },
    { id: "postep", nazwa: "Obsada", wartosc: (p) => (p.suma ? p.gotowe / p.suma : 0), klasa: "min-w-32", komorka: (p) => <Progress aria-label="Obsada" value={p.suma ? (p.gotowe / p.suma) * 100 : 0} /> },
    { id: "stan", nazwa: "Stan", wartosc: (p) => p.dataZatwierdzenia ?? "", komorka: (p) => <Badge variant={p.dataZatwierdzenia ? "secondary" : "outline"}>{p.dataZatwierdzenia ? `zatwierdzony ${data(p.dataZatwierdzenia)}` : "w przygotowaniu"}</Badge> },
  ];

  return (
    <Strona
      tytul="Plany powierzeń"
      opis={`Semestr ${semestr.oznaczenie}, przekazanie do ${data(semestr.termin)}`}
      akcje={
        <>
          <PrzydzialAutomatyczny indeks={indeks} plany={plany.filter((p) => !p.dataZatwierdzenia).map((p) => p.id)} />
          <Potwierdz
            przycisk={<Button variant="outline"><CalendarPlusIcon data-icon="inline-start" />Przygotuj następny rok</Button>}
            tytul="Przygotować następny rok akademicki?"
            opis="Powstaną oba semestry, plany powierzeń trwających naborów oraz rozliczenia pensum ze zniżkami skopiowane z ostatniego roku. Obsadę skopiujesz osobno w każdym planie."
            potwierdz="Przygotuj rok"
            akcja={() => przygotujNastepnyRok({ kopiujRozliczenia: true })}
          />
          <NowyPlan semestr={semestr} semestry={semestry} programy={programy} nabory={nabory} />
        </>
      }
    >
      <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Kierunek albo nabór" />
      <Tabela
        kolumny={kolumny}
        wiersze={widoczne}
        klucz={(p) => p.id}
        onWiersz={(p) => router.push(`/plany/${p.id}`)}
        pusto={`W semestrze ${semestr.oznaczenie} nie utworzono jeszcze planów powierzeń`}
        onWyczysc={plany.length ? () => setSzukane("") : undefined}
      />
    </Strona>
  );
}

function NowyPlan({ semestr, semestry, programy, nabory }: { semestr: Semestr; semestry: Semestr[]; programy: ProgramDoNaboru[]; nabory: Nabor[] }) {
  const [otwarte, setOtwarte] = useState(false);
  const [program, setProgram] = useState<number | null>(null);
  const [start, setStart] = useState<number | null>(semestr.id);
  const [oznaczenie, setOznaczenie] = useState("");
  const [nabor, setNabor] = useState<number | null>(null);
  const [studenci, setStudenci] = useState("100");
  const [trwa, wykonaj] = useAkcja();
  useLayoutEffect(() => () => setOtwarte(false), []);
  const zamknij = () => setOtwarte(false);
  const bezPlanu = nabory.filter((n) => !n.semestry.includes(semestr.id));
  const opcjeSemestrow = semestry.map((s) => ({ value: s.id, label: `Semestr ${s.oznaczenie}` })).reverse();

  const podpowiedz = (programId: number | null, semestrId: number | null) => {
    const p = programy.find((x) => x.id === programId);
    const s = semestry.find((x) => x.id === semestrId);
    if (p && s) setOznaczenie(`${p.nazwa.split(" ").slice(0, 2).join("-")} nabór ${s.rodzaj === "letni" ? `letni ${Number(s.rok.slice(0, 4)) + 1}` : s.rok.slice(0, 4)}`);
  };
  const poleStudentow = (
    <Field>
      <FieldLabel htmlFor="studenci">Liczba studentów</FieldLabel>
      <Input id="studenci" type="number" min={0} className="w-32" value={studenci} onChange={(e) => setStudenci(e.target.value)} />
      <FieldDescription>Wartość początkowa w każdej formie zajęć. Zmienisz ją później w planie.</FieldDescription>
    </Field>
  );

  return (
    <Dialog open={otwarte} onOpenChange={setOtwarte}>
      <DialogTrigger render={<Button />}><PlusIcon data-icon="inline-start" />Nowy nabór lub plan</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nowy nabór lub plan</DialogTitle>
          <DialogDescription>Nabór to instancja planu studiów. Dla niego powstają plany powierzeń kolejnych semestrów.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="nabor">
          <TabsList><TabsTrigger value="nabor">Nowy nabór</TabsTrigger><TabsTrigger value="plan">Plan istniejącego naboru</TabsTrigger></TabsList>
          <TabsContent value="nabor">
            <FieldGroup className="gap-4 pt-3">
              <Field>
                <FieldLabel htmlFor="program">Plan studiów</FieldLabel>
                <WyborZListy id="program" placeholder="Wybierz plan studiów" opcje={programy.map((p) => ({ value: p.id, label: p.nazwa }))} wartosc={program} onZmiana={(x) => { setProgram(x); podpowiedz(x, start); }} />
              </Field>
              <Field>
                <FieldLabel htmlFor="start">Semestr rozpoczęcia</FieldLabel>
                <WyborZListy id="start" placeholder="Wybierz semestr" opcje={opcjeSemestrow} wartosc={start} onZmiana={(x) => { setStart(x); podpowiedz(program, x); }} />
              </Field>
              <Field>
                <FieldLabel htmlFor="oznaczenie">Oznaczenie</FieldLabel>
                <Input id="oznaczenie" value={oznaczenie} onChange={(e) => setOznaczenie(e.target.value)} />
              </Field>
              {poleStudentow}
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={zamknij}>Anuluj</Button>
              <Button disabled={trwa || !program || !start} onClick={() => wykonaj(() => utworzInstancje({ planStudiowId: program!, semestrRozpoczeciaId: start!, oznaczenie, studenci: Number(studenci) }), zamknij)}>Utwórz nabór</Button>
            </DialogFooter>
          </TabsContent>
          <TabsContent value="plan">
            <FieldGroup className="gap-4 pt-3">
              <Field>
                <FieldLabel htmlFor="nabor">Nabór</FieldLabel>
                <WyborZListy id="nabor" placeholder="Wybierz nabór" opcje={bezPlanu.map((n) => ({ value: n.id, label: n.oznaczenie }))} wartosc={nabor} onZmiana={setNabor} />
                <FieldDescription>Nabory bez planu w semestrze {semestr.oznaczenie}.</FieldDescription>
              </Field>
              {poleStudentow}
            </FieldGroup>
            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={zamknij}>Anuluj</Button>
              <Button disabled={trwa || !nabor} onClick={() => wykonaj(() => utworzPlan({ instancjaId: nabor!, semestrId: semestr.id, studenci: Number(studenci) }), zamknij)}>Utwórz plan</Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
