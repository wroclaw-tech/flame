import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { pobierzPozycjeSemestru, pobierzZgloszenia } from "@/server/dane";
import { pobierzObsade } from "@/server/obsada";
import { wybranySemestr, wymagajKonta } from "@/server/sesja";
import { WidokZgloszen } from "./widok";

export const metadata: Metadata = { title: "Zgłoszenia grup" };

async function Tresc() {
  const [konto, { wybrany }] = await Promise.all([wymagajKonta("osobaDokonujacaPowierzen", "pracownikDzialuKsztalcenia"), wybranySemestr()]);
  const dk = konto.role.includes("pracownikDzialuKsztalcenia");
  const wydzialId = konto.role.includes("osobaDokonujacaPowierzen") ? konto.wydzialId : null;
  const [zgloszenia, pozycje, obsada] = await Promise.all([
    dk || wydzialId ? pobierzZgloszenia(dk ? null : wydzialId) : [],
    dk ? pobierzPozycjeSemestru(wybrany.id) : null,
    wydzialId ? pobierzObsade(wydzialId, wybrany.rokId) : null,
  ]);
  return <WidokZgloszen zgloszenia={zgloszenia} pozycje={pozycje} obsada={obsada} semestr={wybrany} />;
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Zgłoszenia grup" />}>
      <Tresc />
    </Suspense>
  );
}
