import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { Strona } from "@/components/app/strona";
import { FormularzPreferencji } from "@/components/obsada/preferencje";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { redirect } from "next/navigation";
import { pobierzKursy, pobierzPreferencje } from "@/server/dane";
import { wybranySemestr, wymagajKonta } from "@/server/sesja";

export const metadata: Metadata = { title: "Moje preferencje" };

async function Tresc() {
  const [konto, { wybrany }] = await Promise.all([wymagajKonta("prowadzacy"), wybranySemestr()]);
  if (!konto.prowadzacyId) redirect("/pulpit");
  const [kursy, preferencje] = await Promise.all([pobierzKursy(konto.wydzialId), pobierzPreferencje(konto.prowadzacyId, wybrany.id)]);
  return (
    <Strona tytul="Moje preferencje" opis={`Semestr ${wybrany.oznaczenie}`}>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Co chcesz prowadzić?</CardTitle>
          <CardDescription>Preferencje widzi osoba przydzielająca zajęcia. Nie są wiążące.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormularzPreferencji key={wybrany.id} prowadzacyId={konto.prowadzacyId} semestrId={wybrany.id} kursy={kursy} preferencje={preferencje} />
        </CardContent>
      </Card>
    </Strona>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Moje preferencje" />}>
      <Tresc />
    </Suspense>
  );
}
