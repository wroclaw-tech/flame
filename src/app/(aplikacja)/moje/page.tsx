import type { Metadata } from "next";
import { Suspense } from "react";
import { SzkieletStrony } from "@/components/app/strona";
import { DownloadIcon } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PensumRoku } from "@/components/app/pensum-roku";
import { StanPropozycji } from "@/components/app/stan";
import { Strona } from "@/components/app/strona";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { data, FORMY, h } from "@/lib/format";
import { pobierzMojePowierzenia } from "@/server/dane";
import { pobierzPropozycje } from "@/server/propozycje";
import { rozliczenieRoku } from "@/server/publiczna";
import { wybranySemestr, wymagajKonta } from "@/server/sesja";

export const metadata: Metadata = { title: "Moje powierzenia" };

async function Tresc() {
  const [konto, { wybrany, semestry }] = await Promise.all([wymagajKonta("prowadzacy"), wybranySemestr()]);
  const id = konto.prowadzacyId;
  if (!id) redirect("/pulpit");
  const rok = semestry.filter((s) => s.rokId === wybrany.rokId);
  const [powierzenia, rozliczenie, ...propozycje] = await Promise.all([
    pobierzMojePowierzenia(id, wybrany.rokId),
    rozliczenieRoku(id, wybrany.rokId),
    ...rok.map((s) => pobierzPropozycje(s.id)),
  ]);
  await io();
  return (
    <Strona tytul="Moje powierzenia" opis={`Rok akademicki ${wybrany.rok}`}>
      {rozliczenie ? <Card><CardContent><PensumRoku rok={wybrany.rok} r={rozliczenie} /></CardContent></Card> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {rok.map((s, i) => {
          const propozycja = propozycje[i]!.find((p) => p.prowadzacyId === id && p.aktualna);
          const moje = powierzenia.filter((p) => p.semestrId === s.id);
          return (
            <Card key={s.id}>
              <CardHeader>
                <CardTitle>Semestr {s.oznaczenie}, {h(moje.reduce((x, p) => x + p.godziny, 0))}</CardTitle>
                <CardDescription className="flex flex-wrap items-center gap-2">
                  Propozycja: <StanPropozycji status={propozycja?.status ?? null} />
                  {propozycja?.status === "wyslana" ? `odpowiedz do ${data(propozycja.termin)}` : null}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {moje.length ? (
                  <ul className="divide-y rounded-lg border text-sm">
                    {moje.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="flex min-w-0 flex-col">
                          <span>{p.kurs}</span>
                          <span className="text-xs text-muted-foreground">{FORMY[p.forma]}, {p.plan}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2 tabular-nums">
                          <Badge variant={p.zatwierdzono ? "secondary" : "outline"}>{p.zatwierdzono ? "zatwierdzone" : "w przygotowaniu"}</Badge>
                          {h(p.godziny)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">Brak powierzeń w tym semestrze</p>}
              </CardContent>
              {moje.length || propozycja ? (
                <CardFooter className="flex-wrap justify-end gap-2">
                  {moje.length ? (
                    <Button variant="outline" nativeButton={false} render={<a href={`/api/eksport/karty?semestr=${s.id}`} download />}><DownloadIcon data-icon="inline-start" />Pobierz kartę</Button>
                  ) : null}
                  {propozycja ? (
                    <Button variant={propozycja.status === "wyslana" ? "default" : "outline"} nativeButton={false} render={<Link href={`/propozycja/${propozycja.token}`} prefetch={false} />}>
                      {propozycja.status === "wyslana" && !propozycja.poTerminie ? "Odpowiedz na propozycję" : "Zobacz propozycję"}
                    </Button>
                  ) : null}
                </CardFooter>
              ) : null}
            </Card>
          );
        })}
      </div>
    </Strona>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Moje powierzenia" />}>
      <Tresc />
    </Suspense>
  );
}
