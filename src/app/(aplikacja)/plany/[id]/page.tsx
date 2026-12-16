import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { rokPlanu } from "@/server/kalendarz";
import { pobierzObsade } from "@/server/obsada";
import { wymagajWydzialu } from "@/server/sesja";
import { WidokPlanu } from "./widok";

export const metadata: Metadata = { title: "Plan powierzeń" };

async function Tresc({ params }: { params: PageProps<"/plany/[id]">["params"] }) {
  const [{ id }, konto] = await Promise.all([params, wymagajWydzialu()]);
  const rokId = await rokPlanu(Number(id) || 0);
  if (!rokId) notFound();
  const obsada = await pobierzObsade(konto.wydzialId, rokId);
  if (!obsada.plany.some((p) => p.id === Number(id))) notFound();
  return <WidokPlanu obsada={obsada} planId={Number(id)} />;
}

export default function Page({ params }: PageProps<"/plany/[id]">) {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Plan powierzeń" />}>
      <Tresc params={params} />
    </Suspense>
  );
}
