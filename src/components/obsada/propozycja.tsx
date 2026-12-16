import { MessageSquareQuoteIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { dataCzas, FORMY, h, RODZAJE_ODPOWIEDZI, ZADANIA } from "@/lib/format";
import type { PozycjaPropozycji, ZadanieZmiany } from "@/lib/typy";
import type { Odpowiedz } from "@/server/propozycje";

export function PozycjePropozycji({ pozycje, uwagi = [] }: { pozycje: PozycjaPropozycji[]; uwagi?: { pozycjaId: number; zadanie: ZadanieZmiany }[] }) {
  return (
    <ul className="divide-y rounded-lg border text-sm">
      {pozycje.map((p) => {
        const uwaga = uwagi.find((u) => u.pozycjaId === p.id);
        return (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <span className="flex min-w-40 flex-1 flex-col">
              <span>{p.kurs}</span>
              <span className="text-xs text-muted-foreground">{FORMY[p.forma]}, <span className="font-mono">{p.kod}</span></span>
            </span>
            {uwaga ? <Badge variant="secondary">{ZADANIA[uwaga.zadanie]}</Badge> : null}
            <span className="tabular-nums">{h(p.godziny)}</span>
          </li>
        );
      })}
      <li className="flex justify-between bg-muted/50 px-3 py-2 font-medium"><span>Razem</span><span className="tabular-nums">{h(pozycje.reduce((s, p) => s + p.godziny, 0))}</span></li>
    </ul>
  );
}

export function Uwagi({ odpowiedz: o }: { odpowiedz: Odpowiedz }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-muted/60 p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <MessageSquareQuoteIcon className="size-3.5" />
        {dataCzas(o.data)}, {o.kanal === "email" ? "e-mail" : "formularz"}{o.rodzaj ? `: ${RODZAJE_ODPOWIEDZI[o.rodzaj]}` : ""}{o.zgoda ? " ze zgodą na obciążenie powyżej progu" : ""}
      </p>
      {o.tresc ? <blockquote className="whitespace-pre-wrap">{o.tresc}</blockquote> : null}
      {o.rozwiazanie ? (
        <p className="text-xs text-muted-foreground">
          {o.rozwiazanie.sposob === "odrzucenie" ? "Odrzucono" : "Zmieniono powierzenia"} {dataCzas(o.rozwiazanie.data)}{o.rozwiazanie.uzasadnienie ? `: ${o.rozwiazanie.uzasadnienie}` : ""}
        </p>
      ) : null}
    </div>
  );
}
