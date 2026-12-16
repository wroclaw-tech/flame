import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzKonta } from "@/server/dane";
import { wymagajKonta } from "@/server/sesja";
import { WidokKont } from "./widok";

export const metadata: Metadata = { title: "Konta użytkowników" };

async function Tresc() {
  const konto = await wymagajKonta("administrator");
  return <WidokKont {...(await pobierzKonta())} mojeId={konto.id} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Konta użytkowników" />}>
      <Tresc />
    </Suspense>
  );
}
