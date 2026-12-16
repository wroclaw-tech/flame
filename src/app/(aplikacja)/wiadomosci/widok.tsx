"use client";

import { InfoIcon } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, Wybor } from "@/components/app/wybor";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { dataCzas, pasuje } from "@/lib/format";
import type { Wiadomosc } from "@/server/wiadomosci";

const RODZAJE: Record<Wiadomosc["rodzaj"], string> = {
  propozycja: "propozycja",
  przypomnienie: "przypomnienie",
  potwierdzenieOdpowiedzi: "potwierdzenie odpowiedzi",
  rozwiazanieUwagi: "rozwiązanie uwagi",
  zatwierdzeniePlanu: "zatwierdzenie planu",
  dorobienieGrupy: "dorobienie grupy",
  kartaPowierzen: "karta powierzeń",
};
const STATUSY: Record<Wiadomosc["status"], string> = { oczekuje: "oczekuje", wyslana: "wysłana", blad: "błąd wysyłki" };

export function WidokWiadomosci({ wiadomosci, poczta }: { wiadomosci: Wiadomosc[]; poczta: boolean }) {
  const [szukane, setSzukane] = useState("");
  const [rodzaj, setRodzaj] = useState<Wiadomosc["rodzaj"] | "">("");
  const [status, setStatus] = useState<Wiadomosc["status"] | "">("");
  const [id, setId] = useState<number | null>(null);
  useLayoutEffect(() => () => setId(null), []);
  const widoczne = wiadomosci.filter((w) => (!rodzaj || w.rodzaj === rodzaj) && (!status || w.status === status) && pasuje(szukane, w.adresat, w.temat));
  const otwarta = wiadomosci.find((w) => w.id === id);
  const kolumny: Kolumna<Wiadomosc>[] = [
    { id: "data", nazwa: "Utworzono", wartosc: (w) => w.utworzono, komorka: (w) => dataCzas(w.utworzono), klasa: "tabular-nums" },
    { id: "adresat", nazwa: "Adresat", wartosc: (w) => w.adresat, klasa: "font-medium" },
    { id: "temat", nazwa: "Temat", wartosc: (w) => w.temat, klasa: "min-w-64" },
    { id: "rodzaj", nazwa: "Rodzaj", wartosc: (w) => RODZAJE[w.rodzaj] },
    { id: "status", nazwa: "Status", wartosc: (w) => STATUSY[w.status], komorka: (w) => <Badge variant={w.status === "blad" ? "destructive" : "outline"}>{STATUSY[w.status]}</Badge> },
  ];
  return (
    <Strona tytul="Wiadomości" opis={`Ostatnie ${wiadomosci.length}`}>
      {poczta ? null : <Alert><InfoIcon /><AlertTitle>Poczta nie jest skonfigurowana</AlertTitle><AlertDescription>Wiadomości czekają tutaj i wyjdą po ustawieniu serwera SMTP.</AlertDescription></Alert>}
      <div className="flex flex-wrap gap-2">
        <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Adresat albo temat" />
        <Wybor etykieta="Rodzaj" opcje={{ "": "Wszystkie rodzaje", ...RODZAJE }} wartosc={rodzaj} onZmiana={setRodzaj} />
        <Wybor etykieta="Status" opcje={{ "": "Wszystkie statusy", ...STATUSY }} wartosc={status} onZmiana={setStatus} />
      </div>
      <Tabela kolumny={kolumny} wiersze={widoczne} klucz={(w) => w.id} onWiersz={(w) => setId(w.id)} pusto="Nie wysłano jeszcze żadnej wiadomości" onWyczysc={wiadomosci.length ? () => { setSzukane(""); setRodzaj(""); setStatus(""); } : undefined} />
      <Sheet open={Boolean(otwarta)} onOpenChange={(o) => !o && setId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {otwarta ? (
            <>
              <SheetHeader><SheetTitle>{otwarta.temat}</SheetTitle><SheetDescription>{otwarta.adresat}, {otwarta.wyslano ? `wysłana ${dataCzas(otwarta.wyslano)}` : STATUSY[otwarta.status]}</SheetDescription></SheetHeader>
              <div className="flex flex-col gap-3 px-4 pb-4 text-sm">
                {otwarta.blad ? <Alert variant="destructive"><AlertTitle>{otwarta.blad}</AlertTitle></Alert> : null}
                <p className="whitespace-pre-wrap break-words">{otwarta.tresc}</p>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </Strona>
  );
}
