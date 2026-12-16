import { OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { h, osoba as nazwa } from "@/lib/format";
import { ocenZmiane, osobyZBrakami, type Indeks } from "@/lib/indeks";
import type { Osoba } from "@/lib/typy";

export function Ostrzezenia({ indeks, osoba, przed, po }: { indeks: Indeks; osoba: Osoba; przed: number; po: number }) {
  const { blokada, zgoda, ponad } = ocenZmiane(osoba, przed, po);
  const r = osoba.rozliczenie;
  if (!r) return null;
  const braki = ponad && !blokada ? osobyZBrakami(indeks, osoba.wydzialId, [osoba.id]) : [];
  return (
    <>
      {blokada ? (
        <Alert variant="destructive">
          <OctagonXIcon />
          <AlertTitle>Limit godzin (RB6)</AlertTitle>
          <AlertDescription>
            Powierzenie przekracza maksymalny limit godzin prowadzącego ({h(r.limit)}). Zmniejsz liczbę godzin lub wybierz
            innego prowadzącego.
          </AlertDescription>
        </Alert>
      ) : null}
      {zgoda ? (
        <Alert className="border-dashed">
          <TriangleAlertIcon />
          <AlertTitle>Ostrzeżenie (RB6)</AlertTitle>
          <AlertDescription>
            Obciążenie {po > przed ? "przekroczy" : "przekracza"} {r.prog}% pensum ({h(r.progGodzin)}) – wymagana pisemna zgoda nauczyciela.
          </AlertDescription>
        </Alert>
      ) : null}
      {braki.length ? (
        <Alert className="border-dashed">
          <TriangleAlertIcon />
          <AlertTitle>Ostrzeżenie (RB7)</AlertTitle>
          <AlertDescription>
            Brakujące godziny mają nauczyciele:{" "}
            {braki.slice(0, 5).map((b) => `${nazwa(b.osoba)} (${h(b.brak)})`).join(", ")}
            {braki.length > 5 ? ` i ${braki.length - 5} innych` : ""}.
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}
