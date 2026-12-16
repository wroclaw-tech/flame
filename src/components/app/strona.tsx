import type { ReactNode } from "react";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

export function Strona({
  tytul,
  opis,
  akcje,
  children,
}: {
  tytul: ReactNode;
  opis?: ReactNode;
  akcje?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-20 flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-background/90 px-4 py-2 backdrop-blur md:rounded-t-xl md:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="h-4! self-center!" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate text-sm font-semibold">{tytul}</h1>
          {opis ? <p className="truncate text-xs text-muted-foreground">{opis}</p> : null}
        </div>
        {akcje ? <div className="flex flex-wrap items-center gap-2">{akcje}</div> : null}
      </header>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">{children}</div>
    </>
  );
}

export function SzkieletStrony({ tytul }: { tytul: string }) {
  return (
    <Strona tytul={tytul} opis="Wczytywanie…">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-9 w-full max-w-lg" />
      <Skeleton className="h-96 w-full" />
    </Strona>
  );
}
