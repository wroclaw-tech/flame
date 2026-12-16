import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzObsade } from "@/server/obsada";
import { pobierzPropozycje } from "@/server/propozycje";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { WidokStanu, type Zakladka } from "./widok";

export const metadata: Metadata = { title: "Stan powierzeń" };

async function Tresc({ searchParams }: { searchParams: PageProps<"/stan">["searchParams"] }) {
  const [{ zakladka }, konto, { wybrany }] = await Promise.all([searchParams, wymagajWydzialu(), wybranySemestr()]);
  const [obsada, propozycje] = await Promise.all([pobierzObsade(konto.wydzialId, wybrany.rokId), pobierzPropozycje(wybrany.id)]);
  const osoby = new Set(obsada.osoby.map((o) => o.id));
  const poczatkowa: Zakladka = zakladka === "obsada" || zakladka === "propozycje" ? zakladka : "pensum";
  return (
    <WidokStanu
      key={poczatkowa}
      poczatkowa={poczatkowa}
      obsada={obsada}
      semestr={wybrany}
      wydzialId={konto.wydzialId}
      propozycje={propozycje
        .filter((p) => p.aktualna && osoby.has(p.prowadzacyId))
        .map(({ id, prowadzacyId, numer, status, termin, wyslana, nieaktualna, pozycje }) => ({
          id, prowadzacyId, numer, status, termin, wyslana, nieaktualna,
          godziny: pozycje.reduce((s, x) => s + x.godziny, 0),
        }))}
    />
  );
}

export default function Page({ searchParams }: PageProps<"/stan">) {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Stan powierzeń" />}>
      <Tresc searchParams={searchParams} />
    </Suspense>
  );
}
