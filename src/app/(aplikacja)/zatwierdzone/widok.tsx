"use client";

import { DownloadIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj } from "@/components/app/wybor";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { data, h, osoba, pasuje } from "@/lib/format";
import type { Semestr } from "@/lib/typy";
import type { WierszPowierzenia, ZatwierdzonyPlan } from "@/server/zatwierdzone";

const nazwa = (p: ZatwierdzonyPlan) => `${p.kierunek}, ${p.stopien} st.`;

export function WidokZatwierdzonych({ plany, powierzenia, semestr, dzis }: { plany: ZatwierdzonyPlan[]; powierzenia: WierszPowierzenia[]; semestr: Semestr; dzis: string }) {
  const zatwierdzone = plany.filter((p) => p.zatwierdzono);
  const [wybrane, setWybrane] = useState<number[]>(() => zatwierdzone.map((p) => p.id));
  const [szukane, setSzukane] = useState("");
  const [zakres, setZakres] = useState<"wszystkie" | "zmiany">("wszystkie");
  const [od, setOd] = useState(dzis);
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx");
  const [trwa, setTrwa] = useState(false);

  const zlaData = zakres === "zmiany" && (!od || od > dzis);
  const doPliku = powierzenia.filter((w) => wybrane.includes(w.planId) && (zakres === "wszystkie" || w.zmieniono >= od));
  const podglad = doPliku.filter((w) => pasuje(szukane, w.kurs, w.kod, w.kierunek, osoba(w)));
  const komunikat = !wybrane.length
    ? "Wskaż co najmniej jeden plan powierzeń"
    : zlaData
      ? "Data nie może być późniejsza niż dzisiejsza"
      : !doPliku.length
        ? zakres === "zmiany" ? `Brak zmian w powierzeniach od ${data(od)}` : "Wybrane plany nie mają powierzeń"
        : null;

  const pobierz = async () => {
    setTrwa(true);
    try {
      const q = new URLSearchParams({ semestr: String(semestr.id), plany: wybrane.join(","), format });
      if (zakres === "zmiany") q.set("od", od);
      const odp = await fetch(`/api/eksport/zatwierdzone?${q}`);
      if (!odp.ok) {
        toast.error(((await odp.json().catch(() => null)) as { blad?: string } | null)?.blad ?? "Nie udało się wygenerować pliku. Spróbuj ponownie");
        return;
      }
      const adres = URL.createObjectURL(await odp.blob());
      const a = document.createElement("a");
      a.href = adres;
      a.download = odp.headers.get("content-disposition")?.match(/filename="(.+?)"/)?.[1] ?? `powierzenia.${format}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(adres), 10_000);
    } catch {
      toast.error("Nie udało się wygenerować pliku. Spróbuj ponownie");
    } finally {
      setTrwa(false);
    }
  };

  const kolumnyPlanow: Kolumna<ZatwierdzonyPlan>[] = [
    {
      id: "wybor", klasa: "w-8",
      nazwa: <Checkbox aria-label="Zaznacz wszystkie plany" disabled={!zatwierdzone.length} checked={wybrane.length > 0 && wybrane.length === zatwierdzone.length} onCheckedChange={(x) => setWybrane(x ? zatwierdzone.map((p) => p.id) : [])} />,
      komorka: (p) => <Checkbox aria-label={`Zaznacz: ${p.instancja}`} disabled={!p.zatwierdzono} checked={wybrane.includes(p.id)} onCheckedChange={(x) => setWybrane((s) => (x ? [...s, p.id] : s.filter((id) => id !== p.id)))} />,
    },
    { id: "plan", nazwa: "Plan powierzeń", wartosc: nazwa, klasa: "min-w-56", komorka: (p) => <span className="flex flex-col font-medium">{nazwa(p)}<span className="text-xs font-normal text-muted-foreground">{p.wydzial}, {p.instancja}, sem. {p.etap}</span></span> },
    { id: "godziny", nazwa: "Godziny", liczba: true, wartosc: (p) => p.godziny, komorka: (p) => h(p.godziny) },
    { id: "zatwierdzono", nazwa: "Zatwierdzony", wartosc: (p) => p.zatwierdzono, komorka: (p) => (p.zatwierdzono ? data(p.zatwierdzono) : <Badge variant="outline">w przygotowaniu</Badge>) },
    { id: "przekazano", nazwa: "Przekazany", wartosc: (p) => p.przekazano, komorka: (p) => <span className="flex flex-col">{data(p.przekazano)}{p.przyczyna ? <span className="text-xs text-muted-foreground">Po terminie: {p.przyczyna}</span> : null}</span> },
    { id: "zmiany", nazwa: "Zmienione po zatwierdzeniu", liczba: true, wartosc: (p) => p.poZatwierdzeniu, komorka: (p) => p.poZatwierdzeniu || "–" },
  ];
  const kolumny: Kolumna<WierszPowierzenia & { klucz: string }>[] = [
    { id: "kierunek", nazwa: "Kierunek", wartosc: (w) => `${w.kierunek}, ${w.stopien} st., sem. ${w.etap}`, klasa: "min-w-44 text-muted-foreground" },
    { id: "kurs", nazwa: "Kurs", wartosc: (w) => w.kurs, klasa: "min-w-52 font-medium" },
    { id: "forma", nazwa: "Forma", wartosc: (w) => w.forma, komorka: (w) => <Badge variant="secondary">{w.forma}</Badge> },
    { id: "godziny", nazwa: "Godziny", liczba: true, wartosc: (w) => w.godziny },
    { id: "osoba", nazwa: "Prowadzący", wartosc: (w) => w.nazwisko, klasa: "min-w-44", komorka: osoba },
    { id: "zmieniono", nazwa: "Zmieniono", wartosc: (w) => w.zmieniono, komorka: (w) => <span className="flex items-center gap-2">{data(w.zmieniono)}{w.poZatwierdzeniu ? <Badge variant="outline">po zatwierdzeniu</Badge> : null}</span> },
  ];

  return (
    <Strona
      tytul="Zatwierdzone powierzenia"
      opis={`Semestr ${semestr.oznaczenie}. Zatwierdzone plany: ${zatwierdzone.length} z ${plany.length}`}
      akcje={<Button disabled={Boolean(komunikat) || trwa} onClick={pobierz}>{trwa ? <Spinner data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}Pobierz {format.toUpperCase()}</Button>}
    >
      {!zatwierdzone.length ? (
        <Alert><AlertTitle>Żaden plan powierzeń semestru {semestr.oznaczenie} nie jest jeszcze zatwierdzony</AlertTitle><AlertDescription>Powierzenia można pobrać dopiero po zatwierdzeniu planu przez wydział.</AlertDescription></Alert>
      ) : null}
      <Tabela kolumny={kolumnyPlanow} wiersze={plany} klucz={(p) => p.id} pusto="W tym semestrze nie ma planów powierzeń" />
      {zatwierdzone.length ? (
        <>
          <div className="flex flex-wrap items-start gap-x-6 gap-y-3 rounded-xl border p-4">
            <Field className="w-auto">
              <FieldLabel>Zakres</FieldLabel>
              <ToggleGroup variant="outline" value={[zakres]} onValueChange={(w) => w[0] && setZakres(w[0] as typeof zakres)}>
                <ToggleGroupItem value="wszystkie">Wszystkie powierzenia</ToggleGroupItem>
                <ToggleGroupItem value="zmiany">Zmiany od daty</ToggleGroupItem>
              </ToggleGroup>
            </Field>
            {zakres === "zmiany" ? (
              <Field className="w-44" data-invalid={zlaData}><FieldLabel htmlFor="od">Zmienione od</FieldLabel><Input id="od" type="date" max={dzis} value={od} aria-invalid={zlaData} onChange={(e) => setOd(e.target.value)} /></Field>
            ) : null}
            <Field className="w-auto">
              <FieldLabel>Format</FieldLabel>
              <ToggleGroup variant="outline" value={[format]} onValueChange={(w) => w[0] && setFormat(w[0] as typeof format)}>
                <ToggleGroupItem value="xlsx">XLSX</ToggleGroupItem>
                <ToggleGroupItem value="csv">CSV</ToggleGroupItem>
              </ToggleGroup>
            </Field>
            <div className="flex-1 self-center text-right text-sm" aria-live="polite">
              {komunikat ? <FieldError>{komunikat}</FieldError> : <FieldDescription>W pliku: {doPliku.length} powierzeń, {h(doPliku.reduce((s, w) => s + w.godziny, 0))}</FieldDescription>}
            </div>
          </div>
          {doPliku.length ? (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-medium">Podgląd pliku</h2>
                <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Kurs, kierunek, prowadzący" />
              </div>
              <Tabela kolumny={kolumny} wiersze={podglad.map((w, i) => ({ ...w, klucz: `${w.planId}-${w.kod}-${w.forma}-${w.email}-${i}` }))} klucz={(w) => w.klucz} onWyczysc={() => setSzukane("")} />
            </section>
          ) : null}
        </>
      ) : null}
    </Strona>
  );
}
