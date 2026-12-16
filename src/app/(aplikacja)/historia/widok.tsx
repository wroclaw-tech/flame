"use client";

import { useState } from "react";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, Wybor } from "@/components/app/wybor";
import { dataCzas, pasuje } from "@/lib/format";
import type { Zdarzenie } from "@/server/wiadomosci";

const KOLUMNY: Kolumna<Zdarzenie>[] = [
  { id: "data", nazwa: "Data", wartosc: (z) => z.data, komorka: (z) => dataCzas(z.data), klasa: "whitespace-nowrap tabular-nums" },
  { id: "kto", nazwa: "Kto", wartosc: (z) => z.kto, klasa: "font-medium" },
  { id: "akcja", nazwa: "Obszar", wartosc: (z) => z.akcja },
  { id: "opis", nazwa: "Zmiana", wartosc: (z) => z.opis, klasa: "min-w-72" },
];

export function WidokHistorii({ zdarzenia }: { zdarzenia: Zdarzenie[] }) {
  const [szukane, setSzukane] = useState("");
  const [akcja, setAkcja] = useState("");
  const akcje = [...new Set(zdarzenia.map((z) => z.akcja))].sort((a, b) => a.localeCompare(b, "pl"));
  return (
    <Strona tytul="Historia zmian" opis="Kto, kiedy i co zmienił">
      <div className="flex flex-wrap gap-2">
        <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Osoba albo treść zmiany" />
        <Wybor etykieta="Obszar" opcje={[{ value: "", label: "Wszystkie obszary" }, ...akcje.map((a) => ({ value: a, label: a }))]} wartosc={akcja} onZmiana={setAkcja} />
      </div>
      <Tabela
        kolumny={KOLUMNY}
        wiersze={zdarzenia.filter((z) => (!akcja || z.akcja === akcja) && pasuje(szukane, z.kto, z.opis))}
        klucz={(z) => z.id}
        pusto="Nie zapisano jeszcze żadnych zmian"
        onWyczysc={zdarzenia.length ? () => { setSzukane(""); setAkcja(""); } : undefined}
      />
    </Strona>
  );
}
