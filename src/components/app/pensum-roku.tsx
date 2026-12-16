import { Progress } from "@/components/ui/progress";
import { h } from "@/lib/format";
import type { Rozliczenie } from "@/server/publiczna";

export function PensumRoku({ rok, r }: { rok: string; r: Rozliczenie }) {
  return (
    <section className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-medium">Pensum w roku {rok}</h2>
        <span className="tabular-nums">{r.razem} z {h(r.pensum)}{r.pensum ? ` (${Math.round((r.razem / r.pensum) * 100)}%)` : ""}</span>
      </div>
      <Progress value={r.pensum ? Math.min(100, (r.razem / r.pensum) * 100) : 100} aria-label="Realizacja pensum" />
      <p className="text-xs text-muted-foreground tabular-nums">
        Semestr zimowy {h(r.zimowy)}, letni {h(r.letni)}{r.inne ? `, w tym prace dyplomowe i inne ${h(r.inne)}` : ""}. Próg pisemnej zgody {h(r.progGodzin)}.
      </p>
    </section>
  );
}
