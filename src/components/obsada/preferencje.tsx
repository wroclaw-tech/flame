"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Wybor, WyborZListy } from "@/components/app/wybor";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FORMY } from "@/lib/format";
import type { Preferencja, RodzajZajec } from "@/lib/typy";
import { zapiszPreferencje } from "@/server/akcje/prowadzacy";
import type { Kurs } from "@/server/dane";

type Wiersz = { kursId: number | null; forma: RodzajZajec | ""; opis: string };
const PUSTY: Wiersz = { kursId: null, forma: "", opis: "" };

export function FormularzPreferencji({ prowadzacyId, semestrId, kursy, preferencje }: { prowadzacyId: number; semestrId: number; kursy: Kurs[]; preferencje: Preferencja[] }) {
  const [wiersze, setWiersze] = useState<Wiersz[]>(() => (preferencje.length ? preferencje.map((p) => ({ kursId: p.kursId, forma: p.forma ?? "", opis: p.opis ?? "" })) : [PUSTY]));
  const [trwa, wykonaj] = useAkcja();
  const zmien = (i: number, z: Partial<Wiersz>) => setWiersze((s) => s.map((x, j) => (j === i ? { ...x, ...z } : x)));
  const opcje = kursy.map((k) => ({ value: k.id, label: k.nazwa, opis: `${k.kod}, ${k.formy.map((f) => f.rodzaj).join(" ")}` }));
  return (
    <div className="flex flex-col gap-3">
      {wiersze.map((w, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-lg border p-3">
          <div className="flex flex-wrap gap-2">
            <WyborZListy className="min-w-56 flex-1" placeholder="Dowolny kurs" opcje={opcje} wartosc={w.kursId} onZmiana={(kursId) => zmien(i, { kursId })} />
            <Wybor etykieta="Forma zajęć" className="w-40" opcje={[{ value: "", label: "dowolna forma" }, ...(Object.entries(FORMY) as [RodzajZajec, string][]).map(([value, label]) => ({ value, label }))]} wartosc={w.forma} onZmiana={(forma) => zmien(i, { forma })} />
            <Button type="button" variant="ghost" size="icon" aria-label="Usuń preferencję" onClick={() => setWiersze((s) => s.filter((_, j) => j !== i))}><Trash2Icon /></Button>
          </div>
          <Textarea aria-label="Dostępność i uwagi" placeholder="Dostępność i uwagi, np. bez piątków" maxLength={1000} value={w.opis} onChange={(e) => zmien(i, { opis: e.target.value })} />
        </div>
      ))}
      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="outline" onClick={() => setWiersze((s) => [...s, PUSTY])}><PlusIcon data-icon="inline-start" />Dodaj preferencję</Button>
        <Button
          disabled={trwa}
          onClick={() =>
            wykonaj(() => zapiszPreferencje({ prowadzacyId, semestrId, preferencje: wiersze.filter((w) => w.kursId || w.forma || w.opis.trim()).map((w) => ({ ...w, forma: w.forma || null })) }))
          }
        >
          {trwa ? <Spinner data-icon="inline-start" /> : null}Zapisz preferencje
        </Button>
      </div>
    </div>
  );
}
