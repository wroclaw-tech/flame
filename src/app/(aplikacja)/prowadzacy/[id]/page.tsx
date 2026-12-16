import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzKursy, pobierzNormy, pobierzOsobe, pobierzPreferencje } from "@/server/dane";
import { pobierzObsade } from "@/server/obsada";
import { wybranySemestr, wymagajWydzialu } from "@/server/sesja";
import { WidokProwadzacego } from "./widok";

export const metadata: Metadata = { title: "Prowadzący" };

async function Tresc({ params }: { params: PageProps<"/prowadzacy/[id]">["params"] }) {
  const [{ id }, konto, { wybrany }] = await Promise.all([params, wymagajWydzialu(), wybranySemestr()]);
  const osobaId = Number(id) || 0;
  const [obsada, dane, normy, kursy, preferencje] = await Promise.all([
    pobierzObsade(konto.wydzialId, wybrany.rokId),
    pobierzOsobe(osobaId, wybrany.rokId),
    pobierzNormy(),
    pobierzKursy(konto.wydzialId),
    pobierzPreferencje(osobaId, wybrany.id),
  ]);
  if (!dane || !obsada.osoby.some((o) => o.id === osobaId)) notFound();
  return (
    <WidokProwadzacego
      key={`${osobaId}-${wybrany.id}`}
      obsada={obsada}
      semestr={wybrany}
      {...dane}
      normy={normy}
      kursy={kursy}
      preferencje={preferencje}
      edycja={dane.osoba.wydzialId === konto.wydzialId}
    />
  );
}

export default function Page({ params }: PageProps<"/prowadzacy/[id]">) {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Prowadzący" />}>
      <Tresc params={params} />
    </Suspense>
  );
}
