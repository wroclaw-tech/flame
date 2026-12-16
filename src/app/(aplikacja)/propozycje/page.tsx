import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { zaDni } from "@/lib/format";
import { pobierzObsade } from "@/server/obsada";
import { pocztaWlaczona } from "@/server/poczta";
import { DOMYSLNA_TRESC, DOMYSLNY_TEMAT, pobierzPropozycje } from "@/server/propozycje";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { WidokPropozycji } from "./widok";

export const metadata: Metadata = { title: "Propozycje przydziałów" };

async function Tresc() {
  const [konto, { wybrany }] = await Promise.all([wymagajWydzialu(), wybranySemestr()]);
  const [obsada, propozycje] = await Promise.all([pobierzObsade(konto.wydzialId, wybrany.rokId), pobierzPropozycje(wybrany.id)]);
  await io();
  const osoby = new Set(obsada.osoby.map((o) => o.id));
  return (
    <WidokPropozycji
      obsada={obsada}
      semestr={wybrany}
      propozycje={propozycje.filter((p) => osoby.has(p.prowadzacyId))}
      poczta={pocztaWlaczona()}
      domyslny={{ temat: DOMYSLNY_TEMAT, tresc: DOMYSLNA_TRESC, termin: zaDni(7), minTermin: zaDni(1) }}
    />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Propozycje przydziałów" />}>
      <Tresc />
    </Suspense>
  );
}
