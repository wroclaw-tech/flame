import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzProgram } from "@/server/dane";
import { wymagajWydzialu } from "@/server/sesja";
import { WidokPlanuStudiow } from "./widok";

export const metadata: Metadata = { title: "Plan studiów" };

async function Tresc({ params }: { params: PageProps<"/program/[id]">["params"] }) {
  const [{ id }, konto] = await Promise.all([params, wymagajWydzialu()]);
  const plan = await pobierzProgram(Number(id) || 0, konto.wydzialId);
  if (!plan) notFound();
  return <WidokPlanuStudiow plan={plan} />;
}

export default function Page({ params }: PageProps<"/program/[id]">) {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Plan studiów" />}>
      <Tresc params={params} />
    </Suspense>
  );
}
