import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzNabory } from "@/server/kalendarz";
import { pobierzObsade } from "@/server/obsada";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { WidokPlanow } from "./widok";

export const metadata: Metadata = { title: "Plany powierzeń" };

async function Tresc() {
  const [konto, { wybrany, semestry }] = await Promise.all([wymagajWydzialu(), wybranySemestr()]);
  const [obsada, nabory] = await Promise.all([pobierzObsade(konto.wydzialId, wybrany.rokId), pobierzNabory(konto.wydzialId)]);
  return <WidokPlanow obsada={obsada} semestr={wybrany} semestry={semestry} {...nabory} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Plany powierzeń" />}>
      <Tresc />
    </Suspense>
  );
}
