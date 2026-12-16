import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { io } from "next/cache";
import { dzisiaj } from "@/lib/format";
import { wybranySemestr, wymagajKonta } from "@/server/sesja";
import { pobierzPlanySemestru, pobierzPowierzenia, widocznePlany } from "@/server/zatwierdzone";
import { WidokZatwierdzonych } from "./widok";

export const metadata: Metadata = { title: "Zatwierdzone powierzenia" };

async function Tresc() {
  const [konto, { wybrany }] = await Promise.all([wymagajKonta("pracownikDzialuKsztalcenia", "osobaDokonujacaPowierzen"), wybranySemestr()]);
  const [wszystkie, powierzenia] = await Promise.all([pobierzPlanySemestru(wybrany.id), pobierzPowierzenia(wybrany.id)]);
  const plany = widocznePlany(wszystkie, konto);
  const widoczne = new Set(plany.map((p) => p.id));
  await io();
  return <WidokZatwierdzonych key={wybrany.id} plany={plany} powierzenia={powierzenia.filter((w) => widoczne.has(w.planId))} semestr={wybrany} dzis={dzisiaj()} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Zatwierdzone powierzenia" />}>
      <Tresc />
    </Suspense>
  );
}
