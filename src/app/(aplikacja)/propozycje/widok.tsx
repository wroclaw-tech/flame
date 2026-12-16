"use client";

import { BellIcon, CopyIcon, ExternalLinkIcon, InfoIcon, MailPlusIcon, SendIcon } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { toast } from "sonner";
import { useAkcja } from "@/components/app/akcje";
import { StanPensum, StanPropozycji } from "@/components/app/stan";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, Wybor } from "@/components/app/wybor";
import { PozycjePropozycji, Uwagi } from "@/components/obsada/propozycja";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { data, dataCzas, h, nazwiskoImie, osoba as nazwa, pasuje, RODZAJE_ODPOWIEDZI } from "@/lib/format";
import { zbudujIndeks } from "@/lib/indeks";
import { stanPensum } from "@/lib/pensum";
import type { Obsada, Osoba, RodzajOdpowiedzi, Semestr } from "@/lib/typy";
import { przypomnij, wyslijKarty, wyslijPropozycje, zarejestrujOdpowiedz } from "@/server/akcje/propozycje";
import type { PelnaPropozycja } from "@/server/propozycje";

type Wiersz = { osoba: Osoba; godziny: number; pozycji: number; razem: number; aktualna?: PelnaPropozycja; starsze: PelnaPropozycja[]; stan: StanWysylki };
type StanWysylki = "doWyslania" | "oczekuje" | "uwagi" | "zaakceptowana";
type Domyslny = { temat: string; tresc: string; termin: string; minTermin: string };

const STANY: Record<StanWysylki | "wszystkie", string> = {
  wszystkie: "Wszystkie statusy",
  doWyslania: "Do wysłania",
  oczekuje: "Czekają na odpowiedź",
  uwagi: "Z uwagami",
  zaakceptowana: "Zaakceptowane",
};
const KARTA = {
  temat: "Karta powierzeń – semestr {semestr}",
  tresc: "Dzień dobry,\n\nw załączniku przesyłamy kartę powierzeń zajęć na semestr {semestr} ({godziny}).",
};

export function WidokPropozycji({ obsada, semestr, propozycje, poczta, domyslny }: {
  obsada: Obsada;
  semestr: Semestr;
  propozycje: PelnaPropozycja[];
  poczta: boolean;
  domyslny: Domyslny;
}) {
  const indeks = zbudujIndeks(obsada);
  const [szukane, setSzukane] = useState("");
  const [stan, setStan] = useState<keyof typeof STANY>("wszystkie");
  const [rodzaj, setRodzaj] = useState<"wszyscy" | "nauczyciele" | "eksperci">("wszyscy");
  const [wybrane, setWybrane] = useState<Set<number>>(new Set());
  const [wysylka, setWysylka] = useState<"propozycje" | "karty" | null>(null);
  const [osobaId, setOsobaId] = useState<number | null>(null);
  const [trwa, wykonaj] = useAkcja();
  useLayoutEffect(() => () => { setWysylka(null); setOsobaId(null); }, []);

  const pozycje = obsada.pozycje.filter((p) => indeks.plany.get(p.planId)!.semestrId === semestr.id);
  const wgOsoby = Map.groupBy(propozycje, (p) => p.prowadzacyId);
  const wiersze = obsada.osoby.flatMap((osoba): Wiersz[] => {
    const moje = pozycje.flatMap((p) => p.powierzenia.filter((x) => x.prowadzacyId === osoba.id));
    const wersje = wgOsoby.get(osoba.id) ?? [];
    if (!moje.length && !wersje.length) return [];
    const [aktualna, ...starsze] = wersje;
    const stanWysylki: StanWysylki =
      aktualna?.status === "zgloszonoUwagi" ? "uwagi" : !aktualna || aktualna.nieaktualna || aktualna.status === "rozwiazana" ? "doWyslania" : aktualna.status === "wyslana" ? "oczekuje" : "zaakceptowana";
    return [{ osoba, godziny: moje.reduce((s, x) => s + x.godziny, 0), pozycji: moje.length, razem: indeks.godziny.get(osoba.id)!.razem, aktualna, starsze, stan: stanWysylki }];
  });
  const widoczne = wiersze.filter(
    (w) => (stan === "wszystkie" || w.stan === stan) && (rodzaj === "wszyscy" || w.osoba.nauczyciel === (rodzaj === "nauczyciele")) && pasuje(szukane, nazwa(w.osoba), w.osoba.katedra),
  );
  const zaznaczone = wiersze.filter((w) => wybrane.has(w.osoba.id));
  const doPrzypomnienia = zaznaczone.filter((w) => w.stan === "oczekuje" && !w.aktualna!.poTerminie);
  const poTerminie = wiersze.filter((w) => w.stan === "oczekuje" && w.aktualna!.poTerminie);
  const ile = (s: StanWysylki) => wiersze.filter((w) => w.stan === s).length;
  const otwarty = wiersze.find((w) => w.osoba.id === osobaId);

  const przelacz = (id: number, tak: boolean) => {
    const nowe = new Set(wybrane);
    if (tak) nowe.add(id);
    else nowe.delete(id);
    setWybrane(nowe);
  };
  const wszystkieWidoczne = widoczne.length > 0 && widoczne.every((w) => wybrane.has(w.osoba.id));

  const kolumny: Kolumna<Wiersz>[] = [
    {
      id: "wybor",
      nazwa: <Checkbox aria-label="Zaznacz wszystkie widoczne" checked={wszystkieWidoczne} indeterminate={!wszystkieWidoczne && widoczne.some((w) => wybrane.has(w.osoba.id))} onCheckedChange={(tak) => setWybrane(tak ? new Set([...wybrane, ...widoczne.map((w) => w.osoba.id)]) : new Set())} />,
      klasa: "w-8",
      komorka: (w) => <Checkbox aria-label={`Zaznacz: ${nazwa(w.osoba)}`} checked={wybrane.has(w.osoba.id)} onCheckedChange={(tak) => przelacz(w.osoba.id, tak === true)} />,
    },
    { id: "osoba", nazwa: "Prowadzący", klasa: "min-w-48 font-medium", wartosc: (w) => nazwiskoImie(w.osoba), komorka: (w) => nazwa(w.osoba) },
    { id: "katedra", nazwa: "Katedra", wartosc: (w) => w.osoba.katedra },
    { id: "godziny", nazwa: "W semestrze", liczba: true, wartosc: (w) => w.godziny, komorka: (w) => h(w.godziny) },
    { id: "pensum", nazwa: "Pensum", wartosc: (w) => w.razem, komorka: (w) => <StanPensum stan={stanPensum(w.osoba.rozliczenie, w.razem)} /> },
    { id: "wersja", nazwa: "Wersja", liczba: true, wartosc: (w) => w.aktualna?.numer, komorka: (w) => w.aktualna?.numer ?? "–" },
    { id: "termin", nazwa: "Termin", wartosc: (w) => w.aktualna?.termin, komorka: (w) => (w.aktualna ? data(w.aktualna.termin) : "–") },
    {
      id: "status",
      nazwa: "Status",
      wartosc: (w) => w.stan,
      komorka: (w) => (
        <span className="flex flex-wrap gap-1">
          <StanPropozycji status={w.aktualna?.status ?? null} nieaktualna={w.aktualna?.nieaktualna} />
          {w.stan === "oczekuje" && w.aktualna!.poTerminie ? <Badge variant="destructive">po terminie, brak zgody</Badge> : null}
          {w.aktualna?.przypomnienie && w.stan === "oczekuje" ? <Badge variant="secondary">przypomniano {data(w.aktualna.przypomnienie)}</Badge> : null}
        </span>
      ),
    },
  ];

  return (
    <Strona
      tytul="Propozycje przydziałów"
      opis={`Semestr ${semestr.oznaczenie}. Do wysłania ${ile("doWyslania")}, czeka ${ile("oczekuje")}, z uwagami ${ile("uwagi")}, zaakceptowane ${ile("zaakceptowana")}`}
      akcje={
        <>
          <Button variant="outline" disabled={!zaznaczone.length} onClick={() => setWysylka("karty")}><MailPlusIcon data-icon="inline-start" />Wyślij karty</Button>
          <Button variant="outline" disabled={trwa || !doPrzypomnienia.length} onClick={() => wykonaj(() => przypomnij({ wersje: doPrzypomnienia.map((w) => w.aktualna!.id) }), () => setWybrane(new Set()))}>
            <BellIcon data-icon="inline-start" />Przypomnij{doPrzypomnienia.length ? ` (${doPrzypomnienia.length})` : ""}
          </Button>
          <Button
            onClick={() => {
              if (!zaznaczone.length) setWybrane(new Set(wiersze.filter((w) => w.stan === "doWyslania" && w.pozycji).map((w) => w.osoba.id)));
              setWysylka("propozycje");
            }}
          >
            <SendIcon data-icon="inline-start" />Wyślij propozycje
          </Button>
        </>
      }
    >
      {!poczta ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Poczta nie jest skonfigurowana</AlertTitle>
          <AlertDescription>Wiadomości nie są wysyłane, tylko zapisywane w widoku <Link href="/wiadomosci">Wiadomości</Link>. Odnośnik do propozycji skopiujesz w szczegółach osoby.</AlertDescription>
        </Alert>
      ) : null}
      {poTerminie.length ? (
        <Alert className="border-dashed">
          <InfoIcon />
          <AlertTitle>Ostrzeżenie (RB6, RB8)</AlertTitle>
          <AlertDescription>Po terminie bez odpowiedzi: {poTerminie.length}. Jeśli obciążenie przekracza próg, milcząca zgoda nie wystarcza i trzeba wysłać propozycję jeszcze raz.</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Prowadzący albo katedra" />
        <Wybor etykieta="Status" opcje={STANY} wartosc={stan} onZmiana={setStan} />
        <Wybor etykieta="Rodzaj" opcje={{ wszyscy: "Wszyscy", nauczyciele: "Nauczyciele akademiccy", eksperci: "Eksperci zewnętrzni" }} wartosc={rodzaj} onZmiana={setRodzaj} />
        {wybrane.size ? <span className="text-sm text-muted-foreground">Zaznaczone: {wybrane.size} <Button variant="link" size="sm" onClick={() => setWybrane(new Set())}>Wyczyść</Button></span> : null}
      </div>
      <Tabela kolumny={kolumny} wiersze={widoczne} klucz={(w) => w.osoba.id} onWiersz={(w) => setOsobaId(w.osoba.id)} pusto="W tym semestrze nie ma jeszcze powierzeń" onWyczysc={wiersze.length ? () => { setSzukane(""); setStan("wszystkie"); setRodzaj("wszyscy"); } : undefined} />

      <Dialog open={wysylka !== null} onOpenChange={(o) => !o && setWysylka(null)}>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
          {wysylka ? (
            <Wysylka key={wysylka} rodzaj={wysylka} domyslny={domyslny} odbiorcy={zaznaczone} semestrId={semestr.id} onZamknij={(wyslano) => { setWysylka(null); if (wyslano) setWybrane(new Set()); }} />
          ) : null}
        </DialogContent>
      </Dialog>

      <Sheet open={Boolean(otwarty)} onOpenChange={(o) => !o && setOsobaId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {otwarty ? (
            <>
              <SheetHeader>
                <SheetTitle>{nazwa(otwarty.osoba)}</SheetTitle>
                <SheetDescription>{otwarty.osoba.email}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-4 pb-6">
                {otwarty.aktualna ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/propozycja/${otwarty.aktualna!.token}`).then(() => toast.success("Odnośnik skopiowany"))}>
                        <CopyIcon data-icon="inline-start" />Kopiuj odnośnik
                      </Button>
                      <a className={buttonVariants({ size: "sm", variant: "outline" })} href={`/propozycja/${otwarty.aktualna.token}`} target="_blank" rel="noreferrer">
                        <ExternalLinkIcon data-icon="inline-start" />Otwórz propozycję
                      </a>
                      {otwarty.stan === "uwagi" ? <Button size="sm" nativeButton={false} render={<Link href="/uwagi" />}>Rozwiąż uwagi</Button> : null}
                    </div>
                    <Wersja propozycja={otwarty.aktualna} />
                    {otwarty.stan === "oczekuje" ? <OdpowiedzZMaila key={otwarty.aktualna.id} propozycja={otwarty.aktualna} /> : null}
                    {otwarty.starsze.map((w) => <Wersja key={w.id} propozycja={w} />)}
                  </>
                ) : <p className="text-sm text-muted-foreground">Nie wysłano jeszcze żadnej propozycji. W tym semestrze: {h(otwarty.godziny)}.</p>}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </Strona>
  );
}

function Wersja({ propozycja: p }: { propozycja: PelnaPropozycja }) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Wersja {p.numer}</h3>
        <StanPropozycji status={p.status} nieaktualna={p.nieaktualna} />
      </div>
      <p className="text-xs text-muted-foreground">Wysłana {dataCzas(p.wyslana)}, termin {data(p.termin)}{p.akceptacja ? `, akceptacja ${data(p.akceptacja)}` : ""}</p>
      {p.informacja ? <p className="text-sm">{p.informacja}</p> : null}
      <PozycjePropozycji pozycje={p.pozycje} uwagi={p.odpowiedzi.flatMap((o) => o.uwagi)} />
      {p.odpowiedzi.map((o) => <Uwagi key={o.id} odpowiedz={o} />)}
    </section>
  );
}

function Wysylka({ rodzaj, domyslny, odbiorcy, semestrId, onZamknij }: { rodzaj: "propozycje" | "karty"; domyslny: Domyslny; odbiorcy: Wiersz[]; semestrId: number; onZamknij: (wyslano: boolean) => void }) {
  const propozycje = rodzaj === "propozycje";
  const [temat, setTemat] = useState(propozycje ? domyslny.temat : KARTA.temat);
  const [tresc, setTresc] = useState(propozycje ? domyslny.tresc : KARTA.tresc);
  const [termin, setTermin] = useState(domyslny.termin);
  const [trwa, wykonaj] = useAkcja();
  const adresaci = odbiorcy.filter((w) => w.pozycji && (!propozycje || w.stan !== "uwagi"));
  const pominieci = odbiorcy.length - adresaci.length;
  const juzAktualne = propozycje ? adresaci.filter((w) => w.stan !== "doWyslania").length : 0;
  const ids = adresaci.map((w) => w.osoba.id);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{propozycje ? "Wyślij propozycje przydziałów" : "Wyślij karty powierzeń"}</DialogTitle>
        <DialogDescription>
          Adresaci: {adresaci.length}{pominieci ? `. Pominięci: ${pominieci} (brak powierzeń${propozycje ? " albo nierozwiązane uwagi" : ""})` : ""}.
          {propozycje ? "" : " Do każdej wiadomości dołączymy kartę w pliku XLSX."}
        </DialogDescription>
      </DialogHeader>
      {juzAktualne ? (
        <Alert className="border-dashed">
          <InfoIcon />
          <AlertTitle>Ostrzeżenie (RB9)</AlertTitle>
          <AlertDescription>{juzAktualne} z tych osób ma już aktualną propozycję. Nowa wersja unieważni ją i będzie wymagała ponownej akceptacji.</AlertDescription>
        </Alert>
      ) : null}
      <FieldGroup className="gap-4">
        {propozycje ? (
          <Field>
            <FieldLabel htmlFor="termin">Termin odpowiedzi</FieldLabel>
            <Input id="termin" type="date" className="w-44" min={domyslny.minTermin} value={termin} onChange={(e) => setTermin(e.target.value)} />
            <FieldDescription>Brak odpowiedzi w terminie oznacza milczącą zgodę, chyba że potrzebna jest pisemna (RB8, RB6).</FieldDescription>
          </Field>
        ) : null}
        <Field><FieldLabel htmlFor="temat">Temat</FieldLabel><Input id="temat" value={temat} onChange={(e) => setTemat(e.target.value)} /></Field>
        <Field>
          <FieldLabel htmlFor="tresc">Treść</FieldLabel>
          <Textarea id="tresc" rows={12} value={tresc} onChange={(e) => setTresc(e.target.value)} />
          <FieldDescription>Pola wypełniane dla każdej osoby: {propozycje ? "{prowadzacy}, {semestr}, {pozycje}, {godziny}, {termin}, {link}" : "{prowadzacy}, {semestr}, {godziny}"}.</FieldDescription>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button variant="outline" onClick={() => onZamknij(false)}>Anuluj</Button>
        <Button
          disabled={trwa || !adresaci.length}
          onClick={() =>
            propozycje
              ? wykonaj(() => wyslijPropozycje({ semestrId, prowadzacyIds: ids, termin, temat, tresc }), () => onZamknij(true))
              : wykonaj(() => wyslijKarty({ semestrId, prowadzacyIds: ids, temat, tresc }), () => onZamknij(true))
          }
        >
          {trwa ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" />}Wyślij ({adresaci.length})
        </Button>
      </DialogFooter>
    </>
  );
}

function OdpowiedzZMaila({ propozycja }: { propozycja: PelnaPropozycja }) {
  const [otwarte, setOtwarte] = useState(false);
  const [rodzaj, setRodzaj] = useState<RodzajOdpowiedzi>("zgoda");
  const [tresc, setTresc] = useState("");
  const [zgoda, setZgoda] = useState(false);
  const [pozycje, setPozycje] = useState<Set<number>>(new Set());
  const [trwa, wykonaj] = useAkcja();
  if (!otwarte) return <Button variant="outline" className="self-start" onClick={() => setOtwarte(true)}>Zapisz odpowiedź z e-maila</Button>;
  return (
    <section className="flex flex-col gap-4 rounded-xl border p-3">
      <h3 className="text-sm font-medium">Odpowiedź z e-maila</h3>
      <Field><FieldLabel htmlFor="odp-tresc">Treść wiadomości prowadzącego</FieldLabel><Textarea id="odp-tresc" rows={4} value={tresc} onChange={(e) => setTresc(e.target.value)} /></Field>
      <Field><FieldLabel htmlFor="odp-rodzaj">Rodzaj odpowiedzi</FieldLabel><Wybor id="odp-rodzaj" opcje={RODZAJE_ODPOWIEDZI} wartosc={rodzaj} onZmiana={setRodzaj} /></Field>
      {rodzaj === "zgoda" ? (
        <Field orientation="horizontal"><Checkbox id="odp-zgoda" checked={zgoda} onCheckedChange={(x) => setZgoda(x === true)} /><FieldLabel htmlFor="odp-zgoda" className="font-normal">Wiadomość zawiera zgodę na obciążenie powyżej progu</FieldLabel></Field>
      ) : (
        <FieldSet>
          <FieldLegend variant="label">Pozycje, których dotyczą uwagi</FieldLegend>
          {propozycja.pozycje.map((p) => (
            <Field key={p.id} orientation="horizontal">
              <Checkbox id={`odp-${p.id}`} checked={pozycje.has(p.id)} onCheckedChange={(x) => { const n = new Set(pozycje); if (x) n.add(p.id); else n.delete(p.id); setPozycje(n); }} />
              <FieldLabel htmlFor={`odp-${p.id}`} className="font-normal">{p.kurs} ({p.forma}), {h(p.godziny)}</FieldLabel>
            </Field>
          ))}
        </FieldSet>
      )}
      <div className="flex gap-2">
        <Button disabled={trwa} onClick={() => wykonaj(() => zarejestrujOdpowiedz({ wersjaId: propozycja.id, rodzaj, tresc, zgoda, uwagi: rodzaj === "zgoda" ? [] : [...pozycje].map((pozycjaId) => ({ pozycjaId, zadanie: rodzaj === "odmowa" ? "rezygnacja" as const : "innaZmiana" as const })) }), () => setOtwarte(false))}>Zapisz odpowiedź</Button>
        <Button variant="outline" onClick={() => setOtwarte(false)}>Anuluj</Button>
      </div>
    </section>
  );
}
