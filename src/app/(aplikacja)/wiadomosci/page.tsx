import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pocztaWlaczona } from "@/server/poczta";
import { wymagajWydzialu } from "@/server/sesja";
import { pobierzWiadomosci } from "@/server/wiadomosci";
import { WidokWiadomosci } from "./widok";

export const metadata: Metadata = { title: "Wiadomości" };

async function Tresc() {
  const konto = await wymagajWydzialu();
  return <WidokWiadomosci wiadomosci={await pobierzWiadomosci(konto.wydzialId)} poczta={pocztaWlaczona()} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Wiadomości" />}>
      <Tresc />
    </Suspense>
  );
}
