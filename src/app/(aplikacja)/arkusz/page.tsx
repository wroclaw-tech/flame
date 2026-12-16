import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzObsade } from "@/server/obsada";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { Arkusz } from "./arkusz";

export const metadata: Metadata = { title: "Arkusz obsady" };

async function Tresc() {
  const [konto, { wybrany }] = await Promise.all([wymagajWydzialu(), wybranySemestr()]);
  return <Arkusz key={wybrany.id} obsada={await pobierzObsade(konto.wydzialId, wybrany.rokId)} semestr={wybrany} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Arkusz obsady" />}>
      <Tresc />
    </Suspense>
  );
}
