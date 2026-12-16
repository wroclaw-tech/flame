import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { zaDni } from "@/lib/format";
import { pobierzObsade } from "@/server/obsada";
import { pobierzPropozycje } from "@/server/propozycje";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { WidokUwag } from "./widok";

export const metadata: Metadata = { title: "Uwagi do rozwiązania" };

async function Tresc() {
  const [konto, { wybrany }] = await Promise.all([wymagajWydzialu(), wybranySemestr()]);
  const [obsada, propozycje] = await Promise.all([pobierzObsade(konto.wydzialId, wybrany.rokId), pobierzPropozycje(wybrany.id)]);
  await io();
  const osoby = new Set(obsada.osoby.map((o) => o.id));
  return (
    <WidokUwag
      obsada={obsada}
      semestr={wybrany}
      propozycje={propozycje.filter((p) => p.aktualna && p.status === "zgloszonoUwagi" && osoby.has(p.prowadzacyId))}
      termin={zaDni(7)}
      minTermin={zaDni(1)}
    />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Uwagi do rozwiązania" />}>
      <Tresc />
    </Suspense>
  );
}
