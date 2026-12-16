"use client";

import { PlusIcon } from "lucide-react";
import { useCallback, useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, Wybor, WyborZListy } from "@/components/app/wybor";
import { DialogObsady, type TrybObsady } from "@/components/obsada/zmien";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { data, FORMY, pasuje, STATUSY_ZGLOSZEN } from "@/lib/format";
import { zbudujIndeks } from "@/lib/indeks";
import type { Obsada, Semestr, StatusZgloszenia } from "@/lib/typy";
import { odrzucZgloszenie, zglosPotrzebeGrupy } from "@/server/akcje/konta";
import type { PozycjaDoZgloszenia, Zgloszenie } from "@/server/dane";

type Filtr = "wszystkie" | StatusZgloszenia;

export function WidokZgloszen({ zgloszenia, pozycje, obsada, semestr }: { zgloszenia: Zgloszenie[]; pozycje: PozycjaDoZgloszenia[] | null; obsada: Obsada | null; semestr: Semestr }) {
  const indeks = obsada ? zbudujIndeks(obsada) : null;
  const [szukane, setSzukane] = useState("");
  const [status, setStatus] = useState<Filtr>("wszystkie");
  const [okno, setOkno] = useState<{ odrzuc?: Zgloszenie } | null>(null);
  const [tryb, setTryb] = useState<TrybObsady | null>(null);
  const zamknij = useCallback(() => setTryb(null), []);
  useLayoutEffect(() => () => setOkno(null), []);
  const widoczne = zgloszenia.filter((z) => (status === "wszystkie" || z.status === status) && pasuje(szukane, z.kurs, z.plan, z.wydzial, z.uzasadnienie));
  const oczekujace = zgloszenia.filter((z) => z.status === "oczekujace").length;

  const kolumny: Kolumna<Zgloszenie>[] = [
    { id: "kurs", nazwa: "Forma zajęć", wartosc: (z) => z.kurs, klasa: "min-w-56", komorka: (z) => <span className="flex flex-col font-medium">{z.kurs} ({z.forma})<span className="text-xs font-normal text-muted-foreground">{z.wydzial}, {z.plan}, {z.semestr}</span></span> },
    { id: "liczba", nazwa: "Nowe grupy", liczba: true, wartosc: (z) => z.liczbaGrup, komorka: (z) => `+${z.liczbaGrup} do ${z.grupy}` },
    { id: "uzasadnienie", nazwa: "Uzasadnienie", klasa: "min-w-64", komorka: (z) => <span className="flex flex-col">{z.uzasadnienie}{z.odpowiedz ? <span className="text-xs text-muted-foreground">Odpowiedź: {z.odpowiedz}</span> : null}</span> },
    { id: "data", nazwa: "Data", wartosc: (z) => z.data, komorka: (z) => data(z.data) },
    { id: "status", nazwa: "Status", wartosc: (z) => STATUSY_ZGLOSZEN[z.status], komorka: (z) => <Badge variant={z.status === "oczekujace" ? "default" : z.status === "odrzucone" ? "outline" : "secondary"}>{STATUSY_ZGLOSZEN[z.status]}</Badge> },
    ...(indeks
      ? [{
          id: "akcje", nazwa: <span className="sr-only">Akcje</span>,
          komorka: (z: Zgloszenie) => {
            const pozycja = indeks.pozycje.get(z.zapotrzebowanieId);
            if (z.status !== "oczekujace") return null;
            if (!pozycja) return <span className="text-xs text-muted-foreground">Rok tego semestru nie jest wybrany</span>;
            return (
              <span className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setOkno({ odrzuc: z })}>Odrzuć</Button>
                <Button size="sm" onClick={() => setTryb({ pozycja, nowaGrupa: true, grupy: z.liczbaGrup, zgloszenieId: z.id })}>Dorób grupę</Button>
              </span>
            );
          },
        }]
      : []),
  ];

  return (
    <Strona
      tytul="Zgłoszenia grup"
      opis={`Oczekujące: ${oczekujace}`}
      akcje={pozycje ? <Button onClick={() => setOkno({})}><PlusIcon data-icon="inline-start" />Zgłoś potrzebę grupy</Button> : null}
    >
      <div className="flex flex-wrap gap-2">
        <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Kurs, plan albo wydział" />
        <Wybor<Filtr> etykieta="Status" opcje={{ wszystkie: "Wszystkie statusy", ...STATUSY_ZGLOSZEN }} wartosc={status} onZmiana={setStatus} />
      </div>
      <Tabela kolumny={kolumny} wiersze={widoczne} klucz={(z) => z.id} pusto="Nie ma zgłoszeń" onWyczysc={zgloszenia.length ? () => { setSzukane(""); setStatus("wszystkie"); } : undefined} />
      <Dialog open={okno !== null} onOpenChange={(o) => !o && setOkno(null)}>
        <DialogContent>
          {okno?.odrzuc ? <Odrzucenie zgloszenie={okno.odrzuc} poZapisie={() => setOkno(null)} /> : okno && pozycje ? <Nowe pozycje={pozycje} semestr={semestr} poZapisie={() => setOkno(null)} /> : null}
        </DialogContent>
      </Dialog>
      {indeks ? <DialogObsady indeks={indeks} tryb={tryb} onZamknij={zamknij} /> : null}
    </Strona>
  );
}

function Nowe({ pozycje, semestr, poZapisie }: { pozycje: PozycjaDoZgloszenia[]; semestr: Semestr; poZapisie: () => void }) {
  const [id, setId] = useState<number | null>(null);
  const [liczba, setLiczba] = useState("1");
  const [uzasadnienie, setUzasadnienie] = useState("");
  const [trwa, wykonaj] = useAkcja();
  const wybrana = pozycje.find((p) => p.id === id);
  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); if (id) wykonaj(() => zglosPotrzebeGrupy({ zapotrzebowanieId: id, liczbaGrup: Number(liczba), uzasadnienie }), poZapisie); }}>
      <DialogHeader>
        <DialogTitle>Zgłoś potrzebę grupy</DialogTitle>
        <DialogDescription>Semestr {semestr.oznaczenie}. Zgłoszenie trafi do wydziału prowadzącego kierunek.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor="z-pozycja">Forma zajęć</FieldLabel>
          <WyborZListy id="z-pozycja" placeholder="Nazwa albo kod kursu" wartosc={id} onZmiana={setId} opcje={pozycje.map((p) => ({ value: p.id, label: `${p.kurs} (${p.forma})`, opis: `${p.wydzial}, ${p.plan}, ${p.kod}` }))} />
          {wybrana ? <FieldDescription>{FORMY[wybrana.forma]}: grupy {wybrana.grupy}, studenci {wybrana.studenci}.</FieldDescription> : null}
        </Field>
        <Field><FieldLabel htmlFor="z-liczba">Liczba nowych grup</FieldLabel><Input id="z-liczba" type="number" min={1} max={50} className="w-28" value={liczba} onChange={(e) => setLiczba(e.target.value)} /></Field>
        <Field><FieldLabel htmlFor="z-opis">Uzasadnienie</FieldLabel><Textarea id="z-opis" required minLength={10} maxLength={2000} value={uzasadnienie} onChange={(e) => setUzasadnienie(e.target.value)} /></Field>
      </FieldGroup>
      <DialogFooter><Button type="submit" disabled={trwa || !id}>Wyślij zgłoszenie</Button></DialogFooter>
    </form>
  );
}

function Odrzucenie({ zgloszenie, poZapisie }: { zgloszenie: Zgloszenie; poZapisie: () => void }) {
  const [odpowiedz, setOdpowiedz] = useState("");
  const [trwa, wykonaj] = useAkcja();
  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); wykonaj(() => odrzucZgloszenie({ id: zgloszenie.id, odpowiedz }), poZapisie); }}>
      <DialogHeader>
        <DialogTitle>Odrzuć zgłoszenie</DialogTitle>
        <DialogDescription>{zgloszenie.kurs} ({zgloszenie.forma}). Uzasadnienie zobaczy dział kształcenia.</DialogDescription>
      </DialogHeader>
      <Field><FieldLabel htmlFor="z-odp">Uzasadnienie</FieldLabel><Textarea id="z-odp" required minLength={10} maxLength={2000} value={odpowiedz} onChange={(e) => setOdpowiedz(e.target.value)} /></Field>
      <DialogFooter><Button type="submit" variant="destructive" disabled={trwa}>Odrzuć zgłoszenie</Button></DialogFooter>
    </form>
  );
}
