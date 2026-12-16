"use client";

import { DownloadIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { ListaPowierzen } from "@/app/(aplikacja)/stan/widok";
import { Potwierdz } from "@/components/app/potwierdz";
import { StanPensum } from "@/components/app/stan";
import { Strona } from "@/components/app/strona";
import { FormularzPreferencji } from "@/components/obsada/preferencje";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { h, osoba as nazwa } from "@/lib/format";
import { razem, zbudujIndeks } from "@/lib/indeks";
import { procentPensum, stanPensum } from "@/lib/pensum";
import type { Obsada, Preferencja, Semestr } from "@/lib/typy";
import { usunProwadzacego } from "@/server/akcje/prowadzacy";
import type { DaneOsoby, Kurs, Norma, RozliczenieOsoby } from "@/server/dane";
import { DaneProwadzacego } from "../dane";
import { Kompetencje } from "./kompetencje";
import { Pensum } from "./pensum";

type Props = {
  obsada: Obsada;
  semestr: Semestr;
  osoba: DaneOsoby;
  rozliczenie: RozliczenieOsoby | null;
  normy: Norma[];
  kursy: Kurs[];
  preferencje: Preferencja[];
  edycja: boolean;
};

export function WidokProwadzacego({ obsada, semestr, osoba, rozliczenie, normy, kursy, preferencje, edycja }: Props) {
  const router = useRouter();
  const indeks = zbudujIndeks(obsada);
  const o = indeks.osoby.get(osoba.id)!;
  const godziny = razem(indeks, osoba.id);
  const r = o.rozliczenie;
  return (
    <Strona
      tytul={nazwa(osoba)}
      opis={[osoba.katedra, osoba.email].filter(Boolean).join(", ")}
      akcje={
        <>
          <Button variant="outline" nativeButton={false} render={<a href={`/api/eksport/karty?semestr=${semestr.id}&osoby=${osoba.id}`} download />}>
            <DownloadIcon data-icon="inline-start" />Pobierz kartę powierzeń
          </Button>
          {edycja && !godziny && !osoba.konto ? (
            <Potwierdz
              przycisk={<Button variant="outline" size="icon" aria-label="Usuń prowadzącego"><Trash2Icon /></Button>}
              tytul="Usunąć prowadzącego?"
              opis={`${nazwa(osoba)} zniknie z listy razem z kompetencjami i preferencjami.`}
              potwierdz="Usuń prowadzącego"
              wariant="destructive"
              akcja={() => usunProwadzacego({ id: osoba.id })}
              poSukcesie={() => router.replace("/prowadzacy")}
            />
          ) : null}
        </>
      }
    >
      {edycja ? null : <Alert><AlertTitle>To osoba z innego wydziału. Jej dane zmienia jej wydział.</AlertTitle></Alert>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm tabular-nums">
        <StanPensum stan={stanPensum(r, godziny)} />
        <span>W roku {semestr.rok}: <strong>{h(godziny)}</strong>{r ? ` z ${h(r.pensum)} (${procentPensum(r, godziny)}%)` : ""}</span>
        {r ? <span className="text-muted-foreground">Próg zgody {h(r.progGodzin)}, limit {h(r.limit)}</span> : null}
      </div>
      <Tabs defaultValue="powierzenia">
        <TabsList className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="powierzenia">Powierzenia</TabsTrigger>
          {edycja && osoba.rodzaj === "nauczyciel" ? <TabsTrigger value="pensum">Pensum i zniżki</TabsTrigger> : null}
          {edycja ? <TabsTrigger value="kursy">Kursy ({osoba.kompetencje.length})</TabsTrigger> : null}
          {edycja ? <TabsTrigger value="preferencje">Preferencje</TabsTrigger> : null}
          {edycja ? <TabsTrigger value="dane">Dane</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="powierzenia" className="grid items-start gap-4 pt-2 lg:grid-cols-2">
          <ListaPowierzen indeks={indeks} osobaId={osoba.id} />
        </TabsContent>
        <TabsContent value="pensum" className="pt-2">
          <Pensum osoba={osoba} rokId={semestr.rokId} rok={semestr.rok} rozliczenie={rozliczenie} normy={normy} godziny={godziny - (r ? r.inne.zimowy + r.inne.letni : 0)} />
        </TabsContent>
        <TabsContent value="kursy" className="pt-2">
          <Kompetencje osoba={osoba} kursy={kursy} />
        </TabsContent>
        <TabsContent value="preferencje" className="pt-2">
          <Card className="max-w-3xl">
            <CardHeader>
              <CardTitle>Preferencje na semestr {semestr.oznaczenie}</CardTitle>
              <CardDescription>Są brane pod uwagę w podpowiedziach i w przydziale automatycznym.</CardDescription>
            </CardHeader>
            <CardContent><FormularzPreferencji prowadzacyId={osoba.id} semestrId={semestr.id} kursy={kursy} preferencje={preferencje} /></CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="dane" className="pt-2">
          <Card className="max-w-2xl"><CardContent><DaneProwadzacego osoba={osoba} przycisk="Zapisz dane" /></CardContent></Card>
        </TabsContent>
      </Tabs>
    </Strona>
  );
}
