import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { WidokImportu } from "./widok";

export const metadata: Metadata = { title: "Import i eksport" };

async function Tresc() {
  const [, { wybrany }] = await Promise.all([wymagajWydzialu(), wybranySemestr()]);
  return <WidokImportu semestr={wybrany} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Import i eksport" />}>
      <Tresc />
    </Suspense>
  );
}
