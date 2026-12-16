"use client";

import { CopyIcon, ListPlusIcon, MoreHorizontalIcon, MoreVerticalIcon, PlusIcon, Trash2Icon, UsersRoundIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Kafelki } from "@/components/app/kafelki";
import { Potwierdz } from "@/components/app/potwierdz";
import { StanObsady } from "@/components/app/stan";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, Wybor } from "@/components/app/wybor";
import { PrzydzialAutomatyczny } from "@/components/obsada/automat";
import { Notatka } from "@/components/obsada/notatka";
import { DialogPowierz } from "@/components/obsada/powierz";
import { ZatwierdzPlan } from "@/components/obsada/zatwierdz";
import { DialogObsady, type TrybObsady } from "@/components/obsada/zmien";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { data, FORMY, h, nazwaPlanu, nazwiskoImie, pasuje } from "@/lib/format";
import { zbudujIndeks } from "@/lib/indeks";
import { godzinyPozycji, nieobsadzone, obsadzone, przewidywaneGrupy } from "@/lib/pensum";
import type { Obsada, Pozycja } from "@/lib/typy";
import { ustawZapotrzebowanie } from "@/server/akcje/obsada";
import { skopiujZPoprzedniegoRoku, usunPlan, usunPozycje, uzupelnijZapotrzebowanie } from "@/server/akcje/plany";

const STANY = { wszystkie: "Wszystkie stany", braki: "Nieobsadzone", komplet: "Obsadzone" };
const FILTR_FORM = { wszystkie: "Wszystkie formy", ...FORMY };

export function WidokPlanu({ obsada, planId }: { obsada: Obsada; planId: number }) {
  const indeks = zbudujIndeks(obsada);
  const plan = indeks.plany.get(planId)!;
  const semestr = indeks.semestry.get(plan.semestrId)!;
  const router = useRouter();
  const [szukane, setSzukane] = useState("");
  const [forma, setForma] = useState<keyof typeof FILTR_FORM>("wszystkie");
  const [stan, setStan] = useState<keyof typeof STANY>("wszystkie");
  const [powierzId, setPowierzId] = useState<number | null>(null);
  const [tryb, setTryb] = useState<TrybObsady | null>(null);
  const [, wykonaj] = useAkcja();

  const zatwierdzony = Boolean(plan.dataZatwierdzenia);
  const wszystkie = obsada.pozycje.filter((p) => p.planId === planId);
  const widoczne = wszystkie.filter(
    (p) =>
      pasuje(szukane, p.kurs, p.kod, ...p.powierzenia.map((x) => nazwiskoImie(indeks.osoby.get(x.prowadzacyId)!))) &&
      (forma === "wszystkie" || p.forma === forma) &&
      (stan === "wszystkie" || nieobsadzone(p) > 0 === (stan === "braki")),
  );
  const suma = wszystkie.reduce((s, p) => s + godzinyPozycji(p), 0);
  const gotowe = wszystkie.reduce((s, p) => s + obsadzone(p), 0);
  const zamknijPowierz = () => setPowierzId(null);
  const zamknijObsade = () => setTryb(null);

  const kolumny: Kolumna<Pozycja>[] = [
    {
      id: "kurs",
      nazwa: "Kurs",
      wartosc: (p) => `${p.kurs} ${p.forma}`,
      klasa: "min-w-56",
      komorka: (p) => (
        <span className="flex flex-col">
          <span className="font-medium">{p.kurs}</span>
          <span className="font-mono text-xs text-muted-foreground">{p.kod}</span>
        </span>
      ),
    },
    { id: "forma", nazwa: "Forma", wartosc: (p) => p.forma, komorka: (p) => <Badge variant="secondary" title={FORMY[p.forma]}>{p.forma}</Badge> },
    { id: "studenci", nazwa: "Studenci", liczba: true, wartosc: (p) => p.studenci, komorka: (p) => <LiczbaWKomorce pozycja={p} pole="studenci" zablokowane={zatwierdzony} /> },
    { id: "grupy", nazwa: "Grupy", liczba: true, wartosc: (p) => p.grupy, komorka: (p) => <LiczbaWKomorce pozycja={p} pole="grupy" zablokowane={zatwierdzony} /> },
    { id: "godziny", nazwa: "Godziny", liczba: true, wartosc: godzinyPozycji },
    {
      id: "obsada",
      nazwa: "Prowadzący",
      klasa: "min-w-52",
      komorka: (p) => (
        <span className="flex flex-col gap-0.5">
          {p.powierzenia.map((x) => (
            <Link key={x.id} href={`/prowadzacy/${x.prowadzacyId}`} className="w-fit text-sm hover:underline">
              {nazwiskoImie(indeks.osoby.get(x.prowadzacyId)!)} <span className="text-muted-foreground tabular-nums">{h(x.godziny)}</span>
              {x.poZatwierdzeniu ? <Badge variant="outline" className="ml-1">po zatwierdzeniu</Badge> : null}
            </Link>
          ))}
          {!p.powierzenia.length ? <span className="text-muted-foreground">–</span> : null}
        </span>
      ),
    },
    { id: "brak", nazwa: "Stan", wartosc: nieobsadzone, komorka: (p) => <StanObsady brak={nieobsadzone(p)} /> },
    {
      id: "akcje",
      nazwa: <span className="sr-only">Akcje</span>,
      klasa: "w-0",
      komorka: (p) => (
        <span className="flex items-center justify-end gap-1">
          <Notatka zapotrzebowanieId={p.id} tresc={p.notatka} kurs={p.kurs} />
          {nieobsadzone(p) > 0 && !zatwierdzony ? (
            <Button size="sm" onClick={() => setPowierzId(p.id)}>Powierz</Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setTryb({ pozycja: p })}>Zmień obsadę</Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Więcej: ${p.kurs} ${p.forma}`} />}>
              <MoreVerticalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setTryb({ pozycja: p })}><UsersRoundIcon />Zmień obsadę</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTryb({ pozycja: p, nowaGrupa: true })}><PlusIcon />Dorób grupę</DropdownMenuItem>
                {!zatwierdzony ? (
                  <DropdownMenuItem disabled={p.powierzenia.length > 0} variant="destructive" onClick={() => wykonaj(() => usunPozycje({ zapotrzebowanieId: p.id }))}>
                    <Trash2Icon />Usuń z planu
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      ),
    },
  ];

  return (
    <Strona
      tytul={nazwaPlanu(plan)}
      opis={`${plan.kierunek}, studia ${plan.formaStudiow}, semestr ${semestr.oznaczenie}`}
      akcje={
        zatwierdzony ? (
          <Badge variant="secondary">zatwierdzony {data(plan.dataZatwierdzenia)}</Badge>
        ) : (
          <>
            <PrzydzialAutomatyczny indeks={indeks} plany={[planId]} />
            <ZatwierdzPlan planId={planId} />
            <MenuPlanu planId={planId} pusty={!gotowe} onUsunieto={() => router.push("/plany")} studenci={wszystkie[0]?.studenci ?? 0} />
          </>
        )
      }
    >
      <Kafelki
        kafelki={[
          { nazwa: "Do powierzenia", wartosc: h(suma) },
          { nazwa: "Obsadzone", wartosc: h(gotowe), opis: suma ? `${Math.round((gotowe / suma) * 100)}%` : undefined },
          { nazwa: "Nieobsadzone", wartosc: h(suma - gotowe), ton: suma - gotowe ? "ostrzezenie" : "dobry", onClick: () => setStan(stan === "braki" ? "wszystkie" : "braki"), aktywny: stan === "braki" },
          { nazwa: "Termin przekazania", wartosc: data(plan.termin), opis: plan.przyczynaOpoznienia ?? undefined },
        ]}
      />
      <div className="flex flex-wrap gap-2">
        <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Kurs, kod albo prowadzący" />
        <Wybor etykieta="Forma zajęć" opcje={FILTR_FORM} wartosc={forma} onZmiana={setForma} />
        <Wybor etykieta="Stan obsady" opcje={STANY} wartosc={stan} onZmiana={setStan} />
      </div>
      <Tabela
        kolumny={kolumny}
        wiersze={widoczne}
        klucz={(p) => p.id}
        pusto="Plan nie ma jeszcze żadnych form zajęć"
        onWyczysc={wszystkie.length ? () => { setSzukane(""); setForma("wszystkie"); setStan("wszystkie"); } : undefined}
      />
      <DialogPowierz indeks={indeks} pozycja={powierzId ? (indeks.pozycje.get(powierzId) ?? null) : null} onZamknij={zamknijPowierz} />
      <DialogObsady indeks={indeks} tryb={tryb} onZamknij={zamknijObsade} />
    </Strona>
  );
}

function LiczbaWKomorce({ pozycja, pole, zablokowane }: { pozycja: Pozycja; pole: "studenci" | "grupy"; zablokowane: boolean }) {
  const wartosc = pozycja[pole];
  const [tekst, setTekst] = useState<string | null>(null);
  const [trwa, wykonaj] = useAkcja();
  if (zablokowane) return wartosc;
  const zapisz = () => {
    const nowa = tekst?.trim();
    setTekst(null);
    if (nowa === undefined || nowa === String(wartosc)) return;
    if (pole === "grupy" && nowa === "") return wykonaj(() => ustawZapotrzebowanie({ zapotrzebowanieId: pozycja.id, grupy: null }));
    if (nowa === "") return;
    wykonaj(() => ustawZapotrzebowanie({ zapotrzebowanieId: pozycja.id, [pole]: Number(nowa) }));
  };
  const reczne = pole === "grupy" && pozycja.grupyReczne;
  return (
    <Input
      inputMode="numeric"
      className="ml-auto h-7 w-16 text-right tabular-nums"
      disabled={trwa}
      value={tekst ?? String(wartosc)}
      title={pole === "grupy" ? (reczne ? `Wpisane ręcznie. Z liczby studentów wychodzi ${przewidywaneGrupy(pozycja.forma, pozycja.studenci)}. Wyczyść pole, aby liczyć automatycznie.` : "Wyliczone z liczby studentów (RB3)") : undefined}
      aria-label={`${pole === "grupy" ? "Grupy" : "Studenci"}: ${pozycja.kurs} ${pozycja.forma}`}
      onChange={(e) => setTekst(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={zapisz}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setTekst(null);
        }
      }}
    />
  );
}

function MenuPlanu({ planId, pusty, studenci, onUsunieto }: { planId: number; pusty: boolean; studenci: number; onUsunieto: () => void }) {
  const [, wykonaj] = useAkcja();
  return (
    <>
      <Potwierdz
        przycisk={<Button variant="outline"><CopyIcon data-icon="inline-start" />Skopiuj z poprzedniego roku</Button>}
        tytul="Skopiować obsadę z poprzedniego roku?"
        opis="Liczba studentów, grupy i obsada zostaną skopiowane do pozycji, które nie mają jeszcze nikogo. Istniejąca obsada się nie zmieni."
        potwierdz="Skopiuj obsadę"
        akcja={() => skopiujZPoprzedniegoRoku({ planId, grupy: true })}
      />
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Więcej działań" />}><MoreHorizontalIcon /></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => wykonaj(() => uzupelnijZapotrzebowanie({ planId, studenci }))}>
              <ListPlusIcon />Uzupełnij formy z programu
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" disabled={!pusty} onClick={() => wykonaj(() => usunPlan({ planId }), onUsunieto)}>
              <Trash2Icon />Usuń pusty plan
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
