"use client";

import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { StanPensum } from "@/components/app/stan";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, Wybor } from "@/components/app/wybor";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { h, nazwiskoImie, osoba as nazwa, pasuje, STANOWISKA } from "@/lib/format";
import { razem, zbudujIndeks } from "@/lib/indeks";
import { stanPensum } from "@/lib/pensum";
import type { Obsada, Osoba, Semestr } from "@/lib/typy";
import { ustawKatedre } from "@/server/akcje/prowadzacy";
import { DaneProwadzacego } from "./dane";

const RODZAJE = { wszyscy: "Wszyscy", nauczyciele: "Nauczyciele akademiccy", eksperci: "Eksperci zewnętrzni", bezRozliczenia: "Nauczyciele bez pensum" };

export function WidokProwadzacych({ obsada, semestr, wydzialId }: { obsada: Obsada; semestr: Semestr; wydzialId: number }) {
  const router = useRouter();
  const indeks = zbudujIndeks(obsada);
  const [szukane, setSzukane] = useState("");
  const [rodzaj, setRodzaj] = useState<keyof typeof RODZAJE>("wszyscy");
  const [katedra, setKatedra] = useState("");
  const [zaznaczone, setZaznaczone] = useState<number[]>([]);
  const [okno, setOkno] = useState<"nowy" | "katedra" | null>(null);
  useLayoutEffect(() => () => setOkno(null), []);

  const osoby = obsada.osoby.filter((o) => o.wydzialId === wydzialId);
  const katedry = [...new Set(osoby.flatMap((o) => o.katedra ?? []))].sort((a, b) => a.localeCompare(b, "pl", { numeric: true }));
  const widoczne = osoby.filter(
    (o) =>
      (rodzaj === "wszyscy" || (rodzaj === "nauczyciele" && o.nauczyciel) || (rodzaj === "eksperci" && !o.nauczyciel) || (rodzaj === "bezRozliczenia" && o.nauczyciel && !o.rozliczenie)) &&
      (!katedra || o.katedra === katedra) &&
      pasuje(szukane, nazwa(o), o.email, o.katedra),
  );
  const wybrane = zaznaczone.filter((id) => widoczne.some((o) => o.id === id));

  const kolumny: Kolumna<Osoba>[] = [
    {
      id: "wybor",
      nazwa: <Checkbox aria-label="Zaznacz wszystkich" checked={wybrane.length > 0 && wybrane.length === widoczne.length} onCheckedChange={(x) => setZaznaczone(x ? widoczne.map((o) => o.id) : [])} />,
      klasa: "w-8",
      komorka: (o) => <Checkbox aria-label={`Zaznacz: ${nazwa(o)}`} checked={wybrane.includes(o.id)} onCheckedChange={(x) => setZaznaczone((s) => (x ? [...s, o.id] : s.filter((id) => id !== o.id)))} />,
    },
    {
      id: "osoba", nazwa: "Prowadzący", wartosc: nazwiskoImie, klasa: "min-w-52",
      komorka: (o) => (
        <Link href={`/prowadzacy/${o.id}`} className="flex flex-col font-medium hover:underline">
          {nazwa(o)}
          <span className="text-xs font-normal text-muted-foreground">{o.email}</span>
        </Link>
      ),
    },
    { id: "katedra", nazwa: "Katedra", wartosc: (o) => o.katedra },
    { id: "stanowisko", nazwa: "Stanowisko", wartosc: (o) => (o.rozliczenie ? STANOWISKA[o.rozliczenie.stanowisko] : o.nauczyciel ? "brak rozliczenia" : "ekspert zewnętrzny") },
    { id: "etat", nazwa: "Etat", liczba: true, wartosc: (o) => o.rozliczenie?.etat, komorka: (o) => o.rozliczenie?.etat.toLocaleString("pl-PL") ?? "–" },
    { id: "znizki", nazwa: "Zniżki", liczba: true, wartosc: (o) => o.rozliczenie?.znizki || null, komorka: (o) => (o.rozliczenie?.znizki ? h(o.rozliczenie.znizki) : "–") },
    { id: "pensum", nazwa: "Pensum", liczba: true, wartosc: (o) => o.rozliczenie?.pensum, komorka: (o) => (o.rozliczenie ? h(o.rozliczenie.pensum) : "–") },
    { id: "razem", nazwa: "Powierzone", liczba: true, wartosc: (o) => razem(indeks, o.id), komorka: (o) => h(razem(indeks, o.id)) },
    { id: "stan", nazwa: "Stan", wartosc: (o) => stanPensum(o.rozliczenie, razem(indeks, o.id)).opis, komorka: (o) => <StanPensum stan={stanPensum(o.rozliczenie, razem(indeks, o.id))} /> },
  ];

  return (
    <Strona
      tytul="Prowadzący"
      opis={`Rok ${semestr.rok}. Osoby: ${osoby.length}`}
      akcje={
        <>
          {wybrane.length ? <Button variant="outline" onClick={() => setOkno("katedra")}>Ustaw katedrę ({wybrane.length})</Button> : null}
          <Button onClick={() => setOkno("nowy")}><PlusIcon data-icon="inline-start" />Dodaj prowadzącego</Button>
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Nazwisko, e-mail, katedra" />
        <Wybor etykieta="Rodzaj" opcje={RODZAJE} wartosc={rodzaj} onZmiana={setRodzaj} />
        <Wybor etykieta="Katedra" opcje={[{ value: "", label: "Wszystkie katedry" }, ...katedry.map((k) => ({ value: k, label: k }))]} wartosc={katedra} onZmiana={setKatedra} />
      </div>
      <Tabela
        kolumny={kolumny}
        wiersze={widoczne}
        klucz={(o) => o.id}
        onWiersz={(o) => router.push(`/prowadzacy/${o.id}`)}
        pusto="Nie ma jeszcze prowadzących"
        onWyczysc={osoby.length ? () => { setSzukane(""); setRodzaj("wszyscy"); setKatedra(""); } : undefined}
      />
      <Dialog open={okno === "nowy"} onOpenChange={(o) => !o && setOkno(null)}>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Dodaj prowadzącego</DialogTitle>
            <DialogDescription>Pensum i kursy uzupełnisz w następnym kroku.</DialogDescription>
          </DialogHeader>
          <DaneProwadzacego katedry={katedry} przycisk="Dodaj prowadzącego" poZapisie={(id) => { setOkno(null); router.push(`/prowadzacy/${id}`); }} />
        </DialogContent>
      </Dialog>
      <Dialog open={okno === "katedra"} onOpenChange={(o) => !o && setOkno(null)}>
        <DialogContent>
          <Katedra osoby={wybrane} katedry={katedry} poZapisie={() => { setOkno(null); setZaznaczone([]); }} />
        </DialogContent>
      </Dialog>
    </Strona>
  );
}

function Katedra({ osoby, katedry, poZapisie }: { osoby: number[]; katedry: string[]; poZapisie: () => void }) {
  const [katedra, setKatedra] = useState("");
  const [trwa, wykonaj] = useAkcja();
  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); wykonaj(() => ustawKatedre({ osoby, katedra }), poZapisie); }}>
      <DialogHeader>
        <DialogTitle>Ustaw katedrę</DialogTitle>
        <DialogDescription>Zmiana obejmie zaznaczone osoby: {osoby.length}.</DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel htmlFor="nowa-katedra">Katedra</FieldLabel>
        <Input id="nowa-katedra" list="lista-katedr" value={katedra} onChange={(e) => setKatedra(e.target.value)} />
        <datalist id="lista-katedr">{katedry.map((k) => <option key={k} value={k} />)}</datalist>
      </Field>
      <DialogFooter><Button type="submit" disabled={trwa}>Zapisz katedrę</Button></DialogFooter>
    </form>
  );
}
