import { ArrowRightIcon } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { Kafelki, type Kafelek } from "@/components/app/kafelki";
import { menuDlaRol } from "@/components/app/menu";
import { Strona, SzkieletStrony } from "@/components/app/strona";
import { Badge } from "@/components/ui/badge";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Progress } from "@/components/ui/progress";
import { data, dzisiaj, h, nazwaPlanu } from "@/lib/format";
import { godzinyPozycji, obsadzone, policzGodziny, stanPensum } from "@/lib/pensum";
import type { Semestr } from "@/lib/typy";
import { pobierzLiczniki } from "@/server/liczniki";
import { pobierzObsade } from "@/server/obsada";
import { pobierzPropozycje, przyjeta } from "@/server/propozycje";
import { wybranySemestr, wymagajKonta } from "@/server/sesja";

export const metadata: Metadata = { title: "Pulpit" };

async function PulpitPowierzen({ wydzialId, semestr }: { wydzialId: number; semestr: Semestr }) {
  "use cache";
  cacheTag("dane");
  cacheLife("minutes");
  const [obsada, propozycje, liczniki] = await Promise.all([
    pobierzObsade(wydzialId, semestr.rokId),
    pobierzPropozycje(semestr.id),
    pobierzLiczniki(semestr.id, wydzialId),
  ]);
  const plany = obsada.plany.filter((p) => p.semestrId === semestr.id);
  const idPlanow = new Set(plany.map((p) => p.id));
  const pozycje = obsada.pozycje.filter((p) => idPlanow.has(p.planId));
  const suma = pozycje.reduce((s, p) => s + godzinyPozycji(p), 0);
  const brak = suma - pozycje.reduce((s, p) => s + obsadzone(p), 0);
  const godziny = policzGodziny(obsada.osoby, obsada.pozycje, obsada.plany, obsada.semestry);
  const stany = obsada.osoby
    .filter((o) => o.wydzialId === wydzialId && o.rozliczenie)
    .map((o) => stanPensum(o.rozliczenie, godziny.get(o.id)!.razem).rodzaj);
  const osoby = new Set(obsada.osoby.map((o) => o.id));
  const aktualne = propozycje.filter((p) => p.aktualna && osoby.has(p.prowadzacyId));
  const zatwierdzone = plany.filter((p) => p.dataZatwierdzenia).length;
  const dni = Math.round((Date.parse(semestr.termin) - Date.parse(dzisiaj())) / 86_400_000);

  const kafelki: Kafelek[] = [
    { nazwa: "Nieobsadzone godziny", wartosc: h(brak), opis: `z ${h(suma)}`, ton: brak ? "ostrzezenie" : "dobry", href: "/stan?zakladka=obsada" },
    { nazwa: "Bez pełnego pensum", wartosc: stany.filter((s) => s === "brak").length, opis: "nauczyciele, cały rok", href: "/stan?zakladka=pensum" },
    {
      nazwa: "Powyżej progu zgody",
      wartosc: stany.filter((s) => s === "zgoda" || s === "limit").length,
      opis: "nauczyciele, cały rok",
      ton: stany.includes("limit") ? "blad" : "zwykly",
      href: "/stan?zakladka=pensum",
    },
    { nazwa: "Oczekują na odpowiedź", wartosc: aktualne.filter((p) => p.status === "wyslana").length, opis: `zaakceptowane: ${aktualne.filter((p) => przyjeta(p.status)).length}`, href: "/propozycje" },
    { nazwa: "Uwagi do rozwiązania", wartosc: liczniki.uwagi, ton: liczniki.uwagi ? "ostrzezenie" : "zwykly", href: "/uwagi" },
    { nazwa: "Zatwierdzone plany", wartosc: `${zatwierdzone} z ${plany.length}`, opis: dni >= 0 ? `termin za ${dni} dni` : `termin minął ${data(semestr.termin)}`, href: "/plany" },
  ];
  return (
    <>
      <Kafelki kafelki={kafelki} />
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">Plany powierzeń w semestrze {semestr.oznaczenie}</h2>
        {plany.length ? (
          <ItemGroup className="gap-2">
            {plany.map((p) => {
              const moje = pozycje.filter((x) => x.planId === p.id);
              const razem = moje.reduce((s, x) => s + godzinyPozycji(x), 0);
              const gotowe = moje.reduce((s, x) => s + obsadzone(x), 0);
              return (
                <Item key={p.id} variant="outline" size="sm" render={<Link href={`/plany/${p.id}`} />}>
                  <ItemContent>
                    <ItemTitle>{nazwaPlanu(p)}</ItemTitle>
                    <ItemDescription>{p.kierunek}, studia {p.formaStudiow}</ItemDescription>
                  </ItemContent>
                  <ItemActions className="w-full sm:w-auto">
                    <Progress value={razem ? (gotowe / razem) * 100 : 0} className="w-full sm:w-32" aria-label="Obsada" />
                    <span className="w-28 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{gotowe} z {h(razem)}</span>
                    <Badge variant={p.dataZatwierdzenia ? "secondary" : "outline"}>{p.dataZatwierdzenia ? "zatwierdzony" : "w przygotowaniu"}</Badge>
                    <ArrowRightIcon className="hidden size-4 text-muted-foreground sm:block" />
                  </ItemActions>
                </Item>
              );
            })}
          </ItemGroup>
        ) : (
          <p className="text-sm text-muted-foreground">W semestrze {semestr.oznaczenie} nie utworzono jeszcze planów powierzeń.</p>
        )}
      </section>
    </>
  );
}

async function Tresc() {
  const konto = await wymagajKonta();
  const { wybrany } = await wybranySemestr();
  const skroty = menuDlaRol(konto.role).flatMap((g) => g.pozycje).filter((p) => p.href !== "/pulpit");
  const odp = konto.role.includes("osobaDokonujacaPowierzen") && konto.wydzialId;
  return (
    <Strona tytul="Pulpit" opis={`Semestr ${wybrany.oznaczenie}, przekazanie powierzeń do ${data(wybrany.termin)}`}>
      {odp ? (
        <PulpitPowierzen wydzialId={odp} semestr={wybrany} />
      ) : (
        <ItemGroup className="max-w-xl gap-2">
          {skroty.map(({ nazwa, href, Ikona }) => (
            <Item key={href} variant="outline" render={<Link href={href} />}>
              <ItemMedia variant="icon"><Ikona /></ItemMedia>
              <ItemContent><ItemTitle>{nazwa}</ItemTitle></ItemContent>
              <ItemActions><ArrowRightIcon className="size-4 text-muted-foreground" /></ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
    </Strona>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<SzkieletStrony tytul="Pulpit" />}>
      <Tresc />
    </Suspense>
  );
}
