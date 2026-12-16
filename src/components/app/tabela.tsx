"use client";

import { ArrowDownIcon, ArrowUpIcon, SearchXIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Kolumna<T> = {
  id: string;
  nazwa: ReactNode;
  wartosc?: (w: T) => string | number | null | undefined;
  komorka?: (w: T) => ReactNode;
  liczba?: boolean;
  klasa?: string;
};

const PORCJA = 100;

export function Tabela<T>({
  kolumny,
  wiersze,
  klucz,
  onWiersz,
  sortuj,
  pusto = "Brak danych",
  onWyczysc,
}: {
  kolumny: Kolumna<T>[];
  wiersze: T[];
  klucz: (w: T) => string | number;
  onWiersz?: (w: T) => void;
  sortuj?: { id: string; malejaco?: boolean };
  pusto?: string;
  onWyczysc?: () => void;
}) {
  const [sort, setSort] = useState(sortuj);
  const [limit, setLimit] = useState(PORCJA);
  const wartosc = kolumny.find((k) => k.id === sort?.id)?.wartosc;
  const posortowane = wartosc
    ? wiersze.toSorted((a, b) => {
        const x = wartosc(a);
        const y = wartosc(b);
        if (x === y) return 0;
        if (x === null || x === undefined || x === "") return 1;
        if (y === null || y === undefined || y === "") return -1;
        const wynik = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pl", { numeric: true });
        return sort!.malejaco ? -wynik : wynik;
      })
    : wiersze;

  if (!wiersze.length) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchXIcon />
          </EmptyMedia>
          <EmptyTitle>{onWyczysc ? "Brak pozycji spełniających kryteria" : pusto}</EmptyTitle>
          {onWyczysc ? <EmptyDescription>Zmień albo wyczyść filtry, żeby zobaczyć więcej.</EmptyDescription> : null}
        </EmptyHeader>
        {onWyczysc ? (
          <EmptyContent>
            <Button variant="outline" size="sm" onClick={onWyczysc}>
              Wyczyść filtry
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {kolumny.map((k) => {
                const aktywna = sort?.id === k.id;
                return (
                  <TableHead
                    key={k.id}
                    aria-sort={aktywna ? (sort.malejaco ? "descending" : "ascending") : undefined}
                    className={cn("h-9 text-xs", k.liczba && "text-right", k.klasa)}
                  >
                    {k.wartosc ? (
                      <button
                        type="button"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                        onClick={() => setSort({ id: k.id, malejaco: aktywna && !sort.malejaco })}
                      >
                        {k.nazwa}
                        {aktywna ? sort.malejaco ? <ArrowDownIcon className="size-3" /> : <ArrowUpIcon className="size-3" /> : null}
                      </button>
                    ) : (
                      k.nazwa
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {posortowane.slice(0, limit).map((w) => (
              <TableRow
                key={klucz(w)}
                className={cn(onWiersz && "cursor-pointer outline-none focus-visible:bg-muted")}
                tabIndex={onWiersz ? 0 : undefined}
                onClick={onWiersz ? (e) => {
                  if (!(e.target as HTMLElement).closest("button,a,input,label,[role=checkbox]")) onWiersz(w);
                } : undefined}
                onKeyDown={onWiersz ? (e) => {
                  if (e.key === "Enter" && e.target === e.currentTarget) onWiersz(w);
                } : undefined}
              >
                {kolumny.map((k) => (
                  <TableCell key={k.id} className={cn("whitespace-normal", k.liczba && "text-right tabular-nums", k.klasa)}>
                    {k.komorka ? k.komorka(w) : k.wartosc?.(w)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {wiersze.length > limit ? (
        <Button variant="outline" className="self-center" onClick={() => setLimit((x) => x + PORCJA * 3)}>
          Pokaż więcej ({wiersze.length - limit})
        </Button>
      ) : null}
    </div>
  );
}
