import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzObsade } from "@/server/obsada";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { WidokProwadzacych } from "./widok";

export const metadata: Metadata = { title: "Prowadzący" };

async function Tresc() {
  const [konto, { wybrany }] = await Promise.all([wymagajWydzialu(), wybranySemestr()]);
  return <WidokProwadzacych obsada={await pobierzObsade(konto.wydzialId, wybrany.rokId)} semestr={wybrany} wydzialId={konto.wydzialId} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Prowadzący" />}>
      <Tresc />
    </Suspense>
  );
}
