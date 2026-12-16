import { CircleAlertIcon, CircleCheckIcon, CircleDashedIcon, CircleXIcon, ClockIcon, MessageSquareIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { h, STATUSY_PROPOZYCJI } from "@/lib/format";
import type { Stan } from "@/lib/pensum";
import type { StatusPropozycji } from "@/lib/typy";

const PENSUM = {
  brak: { Ikona: CircleDashedIcon, klasa: "text-warning" },
  pelne: { Ikona: CircleCheckIcon, klasa: "text-success" },
  zgoda: { Ikona: CircleAlertIcon, klasa: "text-warning" },
  limit: { Ikona: CircleXIcon, klasa: "text-destructive" },
  umowa: { Ikona: null, klasa: "text-muted-foreground" },
};

export function StanPensum({ stan }: { stan: Stan }) {
  const { Ikona, klasa } = PENSUM[stan.rodzaj];
  return (
    <Badge variant="outline">
      {Ikona ? <Ikona className={klasa} /> : null}
      {stan.opis}
    </Badge>
  );
}

export function StanObsady({ brak }: { brak: number }) {
  return (
    <Badge variant="outline">
      {brak > 0 ? <CircleDashedIcon className="text-warning" /> : <CircleCheckIcon className="text-success" />}
      {brak > 0 ? `brakuje ${h(brak)}` : "obsadzone"}
    </Badge>
  );
}

const PROPOZYCJE = {
  wyslana: { Ikona: ClockIcon, klasa: "text-muted-foreground" },
  zaakceptowana: { Ikona: CircleCheckIcon, klasa: "text-success" },
  zaakceptowanaMilczaco: { Ikona: CircleCheckIcon, klasa: "text-success" },
  zgloszonoUwagi: { Ikona: MessageSquareIcon, klasa: "text-warning" },
  rozwiazana: { Ikona: CircleCheckIcon, klasa: "text-muted-foreground" },
};

export function StanPropozycji({ status, nieaktualna }: { status: StatusPropozycji | null; nieaktualna?: boolean }) {
  if (!status) return <Badge variant="outline"><CircleDashedIcon className="text-muted-foreground" />niewysłana</Badge>;
  if (nieaktualna && status !== "zgloszonoUwagi")
    return <Badge variant="outline"><CircleAlertIcon className="text-warning" />wymaga nowej wersji</Badge>;
  const { Ikona, klasa } = PROPOZYCJE[status];
  return (
    <Badge variant="outline">
      <Ikona className={klasa} />
      {STATUSY_PROPOZYCJI[status]}
    </Badge>
  );
}
