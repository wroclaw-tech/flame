"use client";

import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { zapiszProwadzacego } from "@/server/akcje/prowadzacy";
import type { DaneOsoby } from "@/server/dane";

export function DaneProwadzacego({ osoba, katedry = [], przycisk, poZapisie }: { osoba?: DaneOsoby; katedry?: string[]; przycisk: string; poZapisie?: (id: number) => void }) {
  const [dane, setDane] = useState({
    tytul: osoba?.tytul ?? "",
    imie: osoba?.imie ?? "",
    nazwisko: osoba?.nazwisko ?? "",
    adresEmail: osoba?.email ?? "",
    katedra: osoba?.katedra ?? "",
    rodzaj: osoba?.rodzaj ?? ("nauczyciel" as const),
    numer: osoba?.numer ?? "",
  });
  const [trwa, wykonaj] = useAkcja();
  const pole = (nazwa: Exclude<keyof typeof dane, "rodzaj">) => ({ id: nazwa, value: dane[nazwa], onChange: (e: { target: { value: string } }) => setDane((d) => ({ ...d, [nazwa]: e.target.value })) });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        wykonaj(() => zapiszProwadzacego({ id: osoba?.id, ...dane }), (id) => id && poZapisie?.(id));
      }}
    >
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel>Rodzaj</FieldLabel>
          <ToggleGroup variant="outline" value={[dane.rodzaj]} onValueChange={(w) => w[0] && setDane((d) => ({ ...d, rodzaj: w[0] as typeof d.rodzaj }))}>
            <ToggleGroupItem value="nauczyciel">Nauczyciel akademicki</ToggleGroupItem>
            <ToggleGroupItem value="ekspert">Ekspert zewnętrzny</ToggleGroupItem>
          </ToggleGroup>
          <FieldDescription>Ekspert zewnętrzny nie ma pensum.</FieldDescription>
        </Field>
        <div className="grid gap-4 sm:grid-cols-[8rem_1fr_1fr]">
          <Field><FieldLabel htmlFor="tytul">Tytuł</FieldLabel><Input {...pole("tytul")} /></Field>
          <Field><FieldLabel htmlFor="imie">Imię</FieldLabel><Input required {...pole("imie")} /></Field>
          <Field><FieldLabel htmlFor="nazwisko">Nazwisko</FieldLabel><Input required {...pole("nazwisko")} /></Field>
        </div>
        <Field>
          <FieldLabel htmlFor="adresEmail">Adres e-mail</FieldLabel>
          <Input type="email" required {...pole("adresEmail")} />
          <FieldDescription>Na ten adres trafiają propozycje. Służy też do powiązania z kontem USOS.</FieldDescription>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="katedra">Katedra</FieldLabel>
            <Input list="katedry" {...pole("katedra")} />
            <datalist id="katedry">{katedry.map((k) => <option key={k} value={k} />)}</datalist>
          </Field>
          <Field>
            <FieldLabel htmlFor="numer">{dane.rodzaj === "nauczyciel" ? "Numer pracownika" : "Numer umowy (opcjonalnie)"}</FieldLabel>
            <Input required={dane.rodzaj === "nauczyciel"} {...pole("numer")} />
          </Field>
        </div>
        <Button type="submit" className="self-end" disabled={trwa}>{trwa ? <Spinner data-icon="inline-start" /> : null}{przycisk}</Button>
      </FieldGroup>
    </form>
  );
}
