"use client";

import { PlusIcon } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Strona } from "@/components/app/strona";
import { Tabela, type Kolumna } from "@/components/app/tabela";
import { Szukaj, Wybor, WyborZListy } from "@/components/app/wybor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { pasuje, ROLE } from "@/lib/format";
import type { Rola } from "@/lib/typy";
import { zapiszKonto } from "@/server/akcje/konta";
import type { KontoWiersz, pobierzKonta } from "@/server/dane";

type Dane = Awaited<ReturnType<typeof pobierzKonta>>;

export function WidokKont({ konta, wydzialy, osoby, mojeId }: Dane & { mojeId: number }) {
  const [szukane, setSzukane] = useState("");
  const [rola, setRola] = useState<Rola | "">("");
  const [okno, setOkno] = useState<{ konto?: KontoWiersz } | null>(null);
  useLayoutEffect(() => () => setOkno(null), []);
  const widoczne = konta.filter((k) => (!rola || k.role.includes(rola)) && pasuje(szukane, k.login, k.email, k.osoba));
  const kolumny: Kolumna<KontoWiersz>[] = [
    { id: "login", nazwa: "Login", wartosc: (k) => k.login, klasa: "min-w-52", komorka: (k) => <span className="flex flex-col font-medium">{k.login}<span className="text-xs font-normal text-muted-foreground">{k.email ?? "brak adresu e-mail"}</span></span> },
    { id: "role", nazwa: "Role", komorka: (k) => <span className="flex flex-wrap gap-1">{k.role.map((r) => <Badge key={r} variant="secondary">{ROLE[r]}</Badge>)}</span> },
    { id: "wydzial", nazwa: "Wydział", wartosc: (k) => k.wydzial, komorka: (k) => k.wydzial ?? "–" },
    { id: "osoba", nazwa: "Prowadzący", wartosc: (k) => k.osoba, komorka: (k) => k.osoba || "–" },
    { id: "stan", nazwa: "Stan", wartosc: (k) => (k.aktywne ? "aktywne" : "wyłączone"), komorka: (k) => <Badge variant="outline">{k.aktywne ? "aktywne" : "wyłączone"}</Badge> },
  ];
  return (
    <Strona tytul="Konta użytkowników" opis={`Konta: ${konta.length}`} akcje={<Button onClick={() => setOkno({})}><PlusIcon data-icon="inline-start" />Dodaj konto</Button>}>
      <div className="flex flex-wrap gap-2">
        <Szukaj wartosc={szukane} onZmiana={setSzukane} placeholder="Login, e-mail, prowadzący" />
        <Wybor<Rola | ""> etykieta="Rola" opcje={[{ value: "", label: "Wszystkie role" }, ...(Object.entries(ROLE) as [Rola, string][]).map(([value, label]) => ({ value, label }))]} wartosc={rola} onZmiana={setRola} />
      </div>
      <Tabela kolumny={kolumny} wiersze={widoczne} klucz={(k) => k.id} onWiersz={(konto) => setOkno({ konto })} sortuj={{ id: "login" }} onWyczysc={() => { setSzukane(""); setRola(""); }} />
      <Dialog open={okno !== null} onOpenChange={(o) => !o && setOkno(null)}>
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
          {okno ? <Formularz konto={okno.konto} wydzialy={wydzialy} osoby={osoby} moje={okno.konto?.id === mojeId} poZapisie={() => setOkno(null)} /> : null}
        </DialogContent>
      </Dialog>
    </Strona>
  );
}

function Formularz({ konto, wydzialy, osoby, moje, poZapisie }: { konto?: KontoWiersz; wydzialy: Dane["wydzialy"]; osoby: Dane["osoby"]; moje: boolean; poZapisie: () => void }) {
  const [login, setLogin] = useState(konto?.login ?? "");
  const [adresEmail, setEmail] = useState(konto?.email ?? "");
  const [role, setRole] = useState<Rola[]>(konto?.role ?? []);
  const [aktywne, setAktywne] = useState(konto?.aktywne ?? true);
  const [wydzialId, setWydzial] = useState<number | null>(konto?.wydzialId ?? null);
  const [prowadzacyId, setProwadzacy] = useState<number | null>(konto?.prowadzacyId ?? null);
  const [trwa, wykonaj] = useAkcja();
  return (
    <form className="contents" onSubmit={(e) => { e.preventDefault(); wykonaj(() => zapiszKonto({ id: konto?.id, login, adresEmail, role, aktywne, wydzialId, prowadzacyId }), poZapisie); }}>
      <DialogHeader>
        <DialogTitle>{konto ? "Zmień konto" : "Dodaj konto"}</DialogTitle>
        <DialogDescription>Logowanie odbywa się przez USOS. Konto jest rozpoznawane po adresie e-mail.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field><FieldLabel htmlFor="login">Login</FieldLabel><Input id="login" required value={login} onChange={(e) => setLogin(e.target.value)} /></Field>
          <Field><FieldLabel htmlFor="email">Adres e-mail z USOS</FieldLabel><Input id="email" type="email" required value={adresEmail} onChange={(e) => setEmail(e.target.value)} /></Field>
        </div>
        <FieldSet>
          <FieldLegend variant="label">Role</FieldLegend>
          {(Object.entries(ROLE) as [Rola, string][]).map(([r, nazwa]) => (
            <Field key={r} orientation="horizontal">
              <Checkbox id={`r-${r}`} checked={role.includes(r)} disabled={moje && r === "administrator"} onCheckedChange={(x) => setRole((s) => (x ? [...s, r] : s.filter((y) => y !== r)))} />
              <FieldLabel htmlFor={`r-${r}`} className="font-normal">{nazwa}</FieldLabel>
            </Field>
          ))}
        </FieldSet>
        <Field>
          <FieldLabel htmlFor="wydzial">Wydział</FieldLabel>
          <WyborZListy id="wydzial" placeholder="Bez wydziału" opcje={wydzialy.map((w) => ({ value: w.id, label: w.skrot, opis: w.nazwa }))} wartosc={wydzialId} onZmiana={setWydzial} />
          <FieldDescription>Wymagany dla osoby dokonującej powierzeń.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="prowadzacy">Prowadzący</FieldLabel>
          <WyborZListy id="prowadzacy" placeholder="Bez powiązania" opcje={osoby.map((o) => ({ value: o.id, label: o.nazwa, opis: o.email }))} wartosc={prowadzacyId}
            onZmiana={(id) => { setProwadzacy(id); const o = osoby.find((x) => x.id === id); if (o && !wydzialId) setWydzial(o.wydzialId); if (o && !adresEmail) setEmail(o.email); }} />
        </Field>
        <Field orientation="horizontal"><Switch id="aktywne" checked={aktywne} disabled={moje} onCheckedChange={setAktywne} /><FieldLabel htmlFor="aktywne">Konto aktywne</FieldLabel></Field>
      </FieldGroup>
      <DialogFooter><Button type="submit" disabled={trwa}>Zapisz konto</Button></DialogFooter>
    </form>
  );
}
