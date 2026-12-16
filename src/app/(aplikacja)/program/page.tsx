import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzKierunki } from "@/server/dane";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { WidokProgramu } from "./widok";

export const metadata: Metadata = { title: "Program studiów" };

async function Tresc() {
  const [konto, { wybrany }] = await Promise.all([wymagajWydzialu(), wybranySemestr()]);
  return <WidokProgramu kierunki={await pobierzKierunki(konto.wydzialId)} rok={wybrany.rok} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Program studiów" />}>
      <Tresc />
    </Suspense>
  );
}
