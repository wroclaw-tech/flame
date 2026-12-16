"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Kafelek = {
  nazwa: string;
  wartosc: ReactNode;
  opis?: string;
  ton?: "zwykly" | "ostrzezenie" | "blad" | "dobry";
  href?: string;
  onClick?: () => void;
  aktywny?: boolean;
};

const TONY = { zwykly: "", ostrzezenie: "text-warning", blad: "text-destructive", dobry: "text-success" };

export function Kafelki({ kafelki }: { kafelki: Kafelek[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3">
      {kafelki.map(({ nazwa, wartosc, opis, ton = "zwykly", href, onClick, aktywny }) => {
        const klasy = cn(
          "flex min-w-0 flex-col gap-0.5 rounded-xl bg-card px-4 py-3 text-left ring-1 ring-foreground/10",
          (href || onClick) &&
            "cursor-pointer outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
          aktywny && "ring-2 ring-primary",
        );
        const tresc = (
          <>
            <span className="truncate text-xs text-muted-foreground">{nazwa}</span>
            <span className={cn("text-xl font-semibold tabular-nums", TONY[ton])}>{wartosc}</span>
            {opis ? <span className="truncate text-xs text-muted-foreground">{opis}</span> : null}
          </>
        );
        if (href) return <Link key={nazwa} href={href} className={klasy}>{tresc}</Link>;
        if (onClick)
          return (
            <button key={nazwa} type="button" onClick={onClick} aria-pressed={aktywny} className={klasy}>
              {tresc}
            </button>
          );
        return <div key={nazwa} className={klasy}>{tresc}</div>;
      })}
    </div>
  );
}
