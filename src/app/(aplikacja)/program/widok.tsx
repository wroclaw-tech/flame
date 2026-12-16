"use client";

import { ArrowRightIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Potwierdz } from "@/components/app/potwierdz";
import { Strona } from "@/components/app/strona";
import { Wybor } from "@/components/app/wybor";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import type { FormaStudiow, StopienStudiow } from "@/lib/typy";
import { usunKierunek, utworzPlanStudiow, zapiszKierunek } from "@/server/akcje/program";
import type { Kierunek } from "@/server/dane";

type Okno = { rodzaj: "kierunek"; kierunek?: Kierunek } | { rodzaj: "plan"; kierunek: Kierunek } | null;

export function WidokProgramu({ kierunki, rok }: { kierunki: Kierunek[]; rok: string }) {
  const router = useRouter();
  const [okno, setOkno] = useState<Okno>(null);
  useLayoutEffect(() => () => setOkno(null), []);
  return (
    <Strona
      tytul="Program studiów"
      opis="Kierunki, plany studiów i kursy wydziału"
      akcje={<Button onClick={() => setOkno({ rodzaj: "kierunek" })}><PlusIcon data-icon="inline-start" />Dodaj kierunek</Button>}
    >
      {!kierunki.length ? (
        <Empty className="border"><EmptyHeader><EmptyTitle>Nie ma jeszcze kierunków</EmptyTitle><EmptyDescription>Dodaj kierunek albo zaimportuj program z pliku XLSX.</EmptyDescription></EmptyHeader></Empty>
      ) : null}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {kierunki.map((k) => (
          <Card key={k.id}>
            <CardHeader>
              <CardTitle>{k.nazwa}</CardTitle>
              <CardDescription>{k.skrot}</CardDescription>
              <CardAction className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label={`Zmień kierunek ${k.skrot}`} onClick={() => setOkno({ rodzaj: "kierunek", kierunek: k })}><PencilIcon /></Button>
                {k.plany.length ? null : (
                  <Potwierdz
                    przycisk={<Button variant="ghost" size="icon" aria-label={`Usuń kierunek ${k.skrot}`}><Trash2Icon /></Button>}
                    tytul="Usunąć kierunek?" opis={`Kierunek ${k.nazwa} nie ma planów studiów.`} potwierdz="Usuń kierunek" wariant="destructive" akcja={() => usunKierunek({ id: k.id })}
                  />
                )}
                <Button variant="outline" size="sm" onClick={() => setOkno({ rodzaj: "plan", kierunek: k })}><PlusIcon data-icon="inline-start" />Plan studiów</Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              {k.plany.length ? (
                <ItemGroup className="gap-2">
                  {k.plany.map((p) => (
                    <Item key={p.id} variant="outline" size="sm" render={<Link href={`/program/${p.id}`} />}>
                      <ItemContent>
                        <ItemTitle>{p.stopien} stopień, {p.formaStudiow}</ItemTitle>
                        <ItemDescription>Od {p.obowiazujeOd}. Semestry: {p.semestry}, kursy: {p.kursy}, nabory: {p.nabory}</ItemDescription>
                      </ItemContent>
                      <ItemActions><ArrowRightIcon className="size-4 text-muted-foreground" /></ItemActions>
                    </Item>
                  ))}
                </ItemGroup>
              ) : <p className="text-sm text-muted-foreground">Brak planów studiów</p>}
            </CardContent>
          </Card>
        ))}
      </div>
      <Dialog open={okno !== null} onOpenChange={(o) => !o && setOkno(null)}>
        <DialogContent>
          {okno?.rodzaj === "kierunek" ? <FormularzKierunku kierunek={okno.kierunek} poZapisie={() => setOkno(null)} /> : null}
          {okno?.rodzaj === "plan" ? <FormularzPlanu kierunek={okno.kierunek} rok={rok} poZapisie={(id) => { setOkno(null); router.push(`/program/${id}`); }} /> : null}
        </DialogContent>
      </Dialog>
    </Strona>
  );
}

function FormularzKierunku({ kierunek, poZapisie }: { kierunek?: Kierunek; poZapisie: () => void }) {
  const [nazwa, setNazwa] = useState(kierunek?.nazwa ?? "");
  const [skrot, setSkrot] = useState(kierunek?.skrot ?? "");
  const [trwa, wykonaj] = useAkcja();
  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); wykonaj(() => zapiszKierunek({ id: kierunek?.id, nazwa, skrot }), poZapisie); }}>
      <DialogHeader>
        <DialogTitle>{kierunek ? "Zmień kierunek" : "Dodaj kierunek"}</DialogTitle>
        <DialogDescription>Skrót jest używany w nazwach planów powierzeń.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <Field><FieldLabel htmlFor="k-nazwa">Nazwa</FieldLabel><Input id="k-nazwa" required value={nazwa} onChange={(e) => setNazwa(e.target.value)} /></Field>
        <Field><FieldLabel htmlFor="k-skrot">Skrót</FieldLabel><Input id="k-skrot" required className="w-32" value={skrot} onChange={(e) => setSkrot(e.target.value)} /></Field>
      </FieldGroup>
      <DialogFooter><Button type="submit" disabled={trwa}>Zapisz kierunek</Button></DialogFooter>
    </form>
  );
}

function FormularzPlanu({ kierunek, rok, poZapisie }: { kierunek: Kierunek; rok: string; poZapisie: (id: number) => void }) {
  const [stopien, setStopien] = useState<StopienStudiow>("I");
  const [forma, setForma] = useState<FormaStudiow>("stacjonarne");
  const [od, setOd] = useState(rok);
  const [etapy, setEtapy] = useState("7");
  const [trwa, wykonaj] = useAkcja();
  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); wykonaj(() => utworzPlanStudiow({ kierunekId: kierunek.id, stopien, formaStudiow: forma, obowiazujeOd: od, etapy: Number(etapy) }), (id) => id && poZapisie(id)); }}>
      <DialogHeader>
        <DialogTitle>Dodaj plan studiów</DialogTitle>
        <DialogDescription>{kierunek.nazwa}</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field><FieldLabel htmlFor="p-stopien">Stopień</FieldLabel><Wybor id="p-stopien" opcje={{ I: "I stopień", II: "II stopień" }} wartosc={stopien} onZmiana={(s) => { setStopien(s); setEtapy(s === "I" ? "7" : "3"); }} /></Field>
          <Field><FieldLabel htmlFor="p-forma">Forma studiów</FieldLabel><Wybor id="p-forma" opcje={{ stacjonarne: "stacjonarne", niestacjonarne: "niestacjonarne" }} wartosc={forma} onZmiana={setForma} /></Field>
          <Field><FieldLabel htmlFor="p-od">Obowiązuje od</FieldLabel><Input id="p-od" required value={od} onChange={(e) => setOd(e.target.value)} /></Field>
          <Field><FieldLabel htmlFor="p-etapy">Liczba semestrów</FieldLabel><Input id="p-etapy" type="number" min={1} max={8} required value={etapy} onChange={(e) => setEtapy(e.target.value)} /></Field>
        </div>
        <FieldDescription>Kursy dodasz w widoku planu.</FieldDescription>
      </FieldGroup>
      <DialogFooter><Button type="submit" disabled={trwa}>Utwórz plan studiów</Button></DialogFooter>
    </form>
  );
}
