import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { wymagajKonta } from "@/server/sesja";
import { pobierzHistorie } from "@/server/wiadomosci";
import { WidokHistorii } from "./widok";

export const metadata: Metadata = { title: "Historia zmian" };

async function Tresc() {
  const konto = await wymagajKonta("osobaDokonujacaPowierzen", "administrator");
  return <WidokHistorii zdarzenia={await pobierzHistorie(konto.role.includes("administrator") ? null : konto.wydzialId ?? -1)} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Historia zmian" />}>
      <Tresc />
    </Suspense>
  );
}
