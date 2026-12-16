"use client";

import { CheckIcon, ChevronsDownUpIcon, ChevronsUpDownIcon, DownloadIcon, KeyboardIcon, Redo2Icon, StickyNoteIcon, Undo2Icon, UsersRoundIcon } from "lucide-react";
import { useOffline } from "next/offline";
import { useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition, type ClipboardEvent, type KeyboardEvent, type PointerEvent } from "react";
import { toast } from "sonner";
import { Strona } from "@/components/app/strona";
import { useAkcja } from "@/components/app/akcje";
import { Szukaj, Wybor, WyborZListy } from "@/components/app/wybor";
import { DialogObsady, type TrybObsady } from "@/components/obsada/zmien";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { h, nazwaPlanu, nazwiskoImie, odmiana, osoba as nazwa, pasuje } from "@/lib/format";
import { zbudujIndeks } from "@/lib/indeks";
import { godzinyPozycji, nieobsadzone, stanPensum } from "@/lib/pensum";
import { doTsv, liczbaZKomorki, zTsv } from "@/lib/schowek";
import type { Obsada, Pozycja, Semestr } from "@/lib/typy";
import { cn } from "@/lib/utils";
import { powierzWiele, zapiszNotatke } from "@/server/akcje/obsada";

type Punkt = { r: number; c: number };
type Zmiana = { zapotrzebowanieId: number; prowadzacyId: number; bylo: number; godziny: number };

const RH = 28;
const CW = 56;
const ZAPAS = 4;
const SEMESTRY = { wybrany: "Wybrany semestr", oba: "Oba semestry" };
const SKROTY: [string, string][] = [
  ["Strzałki, Tab, Enter", "ruch po komórkach"],
  ["cyfry albo F2", "edycja"],
  ["Delete", "usunięcie godzin"],
  ["Shift + strzałki", "zaznaczanie"],
  ["⌘/Ctrl + strzałki", "skok na krawędź"],
  ["⌘/Ctrl + C, X, V", "kopiuj, wytnij, wklej (także z Excela)"],
  ["⌘/Ctrl + D", "wypełnij w dół"],
  ["⌘/Ctrl + Z, Shift + Z", "cofnij, ponów"],
];

const wartoscKomorki = (p: Pozycja, osobaId: number) => p.powierzenia.reduce((s, x) => (x.prowadzacyId === osobaId ? s + x.godziny : s), 0);

function nanies(pozycje: Pozycja[], zmiany: Zmiana[]): Pozycja[] {
  const wg = Map.groupBy(zmiany, (z) => z.zapotrzebowanieId);
  return pozycje.map((p) => {
    const moje = wg.get(p.id);
    if (!moje) return p;
    let powierzenia = p.powierzenia;
    for (const z of moje) {
      const stare = powierzenia.find((x) => x.prowadzacyId === z.prowadzacyId);
      powierzenia = powierzenia.filter((x) => x.prowadzacyId !== z.prowadzacyId);
      if (z.godziny) powierzenia = [...powierzenia, { id: -z.prowadzacyId, poZatwierdzeniu: false, notatka: null, ...stare, prowadzacyId: z.prowadzacyId, godziny: z.godziny }];
    }
    return { ...p, powierzenia };
  });
}

export function Arkusz({ obsada, semestr }: { obsada: Obsada; semestr: Semestr }) {
  const [pozycje, naniesZmiany] = useOptimistic(obsada.pozycje, nanies);
  const [zapisuje, startZapisu] = useTransition();
  const [wKolejce, setWKolejce] = useState(0);
  const offline = useOffline();
  const indeks = zbudujIndeks({ ...obsada, pozycje });

  const [zakres, setZakres] = useState<keyof typeof SEMESTRY>("wybrany");
  const [planId, setPlanId] = useState<number | null>(null);
  const [kurs, setKurs] = useState("");
  const [szukanaOsoba, setSzukanaOsoba] = useState("");
  const [katedra, setKatedra] = useState("wszystkie");
  const [tylkoBraki, setTylkoBraki] = useState(false);
  const [tylkoZGodzinami, setTylkoZGodzinami] = useState(false);
  const [pelnyNaglowek, setPelnyNaglowek] = useState(true);

  const [aktywna, setAktywna] = useState<Punkt>({ r: 0, c: 0 });
  const [kotwica, setKotwica] = useState<Punkt>({ r: 0, c: 0 });
  const [edycja, setEdycja] = useState<{ tekst: string; zKlawiatury: boolean } | null>(null);
  const [cofnij, setCofnij] = useState<Zmiana[][]>([]);
  const [ponow, setPonow] = useState<Zmiana[][]>([]);
  const [tryb, setTryb] = useState<TrybObsady | null>(null);
  const [brakKompetencji, setBrakKompetencji] = useState<{ zmiany: Zmiana[]; opis: string } | null>(null);
  const [notatka, setNotatka] = useState<{ pozycja: Pozycja; osobaId?: number; tekst: string } | null>(null);
  const [zapisujeNotatke, wykonajNotatke] = useAkcja();

  const ramka = useRef<HTMLDivElement>(null);
  const ciagnie = useRef(false);
  const edytuje = useRef(false);
  const [okno, setOkno] = useState({ top: 0, left: 0, w: 1200, h: 700 });

  const idPlanow = new Set(obsada.plany.filter((p) => (zakres === "oba" || p.semestrId === semestr.id) && (!planId || p.id === planId)).map((p) => p.id));
  const kolejnosc = new Map(obsada.plany.map((p, i) => [p.id, i]));
  // Filtr braków patrzy na stan zapisany, żeby wiersz nie znikał spod kursora w trakcie wpisywania.
  const zBrakami = new Set(obsada.pozycje.filter((p) => nieobsadzone(p) > 0).map((p) => p.id));
  const wiersze = pozycje
    .filter((p) => idPlanow.has(p.planId) && (!tylkoBraki || zBrakami.has(p.id)) && pasuje(kurs, p.kurs, p.kod))
    .sort((a, b) => kolejnosc.get(a.planId)! - kolejnosc.get(b.planId)!);
  const zGodzinami = new Set(wiersze.flatMap((p) => p.powierzenia.map((x) => x.prowadzacyId)));
  const kolumny = obsada.osoby
    .filter(
      (o) =>
        (katedra === "wszystkie" || (katedra === "bez" ? !o.katedra : o.katedra === katedra)) &&
        pasuje(szukanaOsoba, nazwa(o)) &&
        (!tylkoZGodzinami || zGodzinami.has(o.id)),
    )
    .sort((a, b) => Number(b.nauczyciel) - Number(a.nauczyciel));
  const kolumnaOsoby = new Map(kolumny.map((o, i) => [o.id, i]));
  const katedry = [...new Set(obsada.osoby.map((o) => o.katedra).filter((k): k is string => Boolean(k)))].sort();

  const waski = okno.w < 760;
  const LEWA = waski ? 190 : 560;
  const opisy = pelnyNaglowek ? (["Katedra", "Pensum", "Limit", "Zima", "Lato", "Razem", "Różnica"] as const) : (["Razem", "Różnica"] as const);
  const HW = 124 + opisy.length * 18;

  const r0 = Math.max(0, Math.floor(okno.top / RH) - ZAPAS);
  const r1 = Math.min(wiersze.length, Math.ceil((okno.top + okno.h - HW) / RH) + ZAPAS);
  const c0 = Math.max(0, Math.floor(okno.left / CW) - ZAPAS);
  const c1 = Math.min(kolumny.length, Math.ceil((okno.left + okno.w - LEWA) / CW) + ZAPAS);

  const akt = { r: Math.min(aktywna.r, Math.max(0, wiersze.length - 1)), c: Math.min(aktywna.c, Math.max(0, kolumny.length - 1)) };
  const kot = { r: Math.min(kotwica.r, Math.max(0, wiersze.length - 1)), c: Math.min(kotwica.c, Math.max(0, kolumny.length - 1)) };
  const zazn = { r0: Math.min(akt.r, kot.r), r1: Math.max(akt.r, kot.r), c0: Math.min(akt.c, kot.c), c1: Math.max(akt.c, kot.c) };
  const wiersz = wiersze[akt.r];
  const osoba = kolumny[akt.c];
  const zablokowany = (p: Pozycja) => Boolean(indeks.plany.get(p.planId)!.dataZatwierdzenia);

  useEffect(() => {
    const el = ramka.current!;
    const odczytaj = () =>
      setOkno((o) => {
        const n = { top: Math.floor(el.scrollTop / RH) * RH, left: Math.floor(el.scrollLeft / CW) * CW, w: el.clientWidth, h: el.clientHeight };
        return n.top === o.top && n.left === o.left && n.w === o.w && n.h === o.h ? o : n;
      });
    odczytaj();
    el.addEventListener("scroll", odczytaj, { passive: true });
    const obserwator = new ResizeObserver(odczytaj);
    obserwator.observe(el);
    return () => {
      el.removeEventListener("scroll", odczytaj);
      obserwator.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!wKolejce) return;
    const ostrzez = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ostrzez);
    return () => window.removeEventListener("beforeunload", ostrzez);
  }, [wKolejce]);

  useLayoutEffect(
    () => () => {
      setTryb(null);
      setNotatka(null);
      setBrakKompetencji(null);
    },
    [],
  );

  const przejdz = (cel: Punkt, rozszerz = false) => {
    const p = { r: Math.max(0, Math.min(wiersze.length - 1, cel.r)), c: Math.max(0, Math.min(kolumny.length - 1, cel.c)) };
    setAktywna(p);
    if (!rozszerz) setKotwica(p);
    const el = ramka.current!;
    const [x, y] = [p.c * CW, p.r * RH];
    if (y < el.scrollTop) el.scrollTop = y;
    else if (y + RH > el.scrollTop + el.clientHeight - HW) el.scrollTop = y + RH - (el.clientHeight - HW) + 2;
    if (x < el.scrollLeft) el.scrollLeft = x;
    else if (x + CW > el.scrollLeft + el.clientWidth - LEWA) el.scrollLeft = x + CW - (el.clientWidth - LEWA) + 2;
  };

  const zapisz = (zmiany: Zmiana[], { historia = "nowa", dodajKompetencje = false }: { historia?: "nowa" | "cofnij" | "ponow"; dodajKompetencje?: boolean } = {}) => {
    const istotne = zmiany.filter((z) => z.godziny !== z.bylo);
    if (!istotne.length) return;
    const zamkniety = istotne.find((z) => zablokowany(indeks.pozycje.get(z.zapotrzebowanieId)!));
    if (zamkniety) {
      toast.error("Plan jest zatwierdzony. Użyj „Zmień obsadę”, aby przekazać godziny w całości.");
      return;
    }
    const po = nanies(pozycje, istotne);
    const zaDuzo = po.find((p) => istotne.some((z) => z.zapotrzebowanieId === p.id && z.godziny > z.bylo) && nieobsadzone(p) < 0);
    if (zaDuzo) {
      toast.error(`${zaDuzo.kurs} (${zaDuzo.forma}): o ${h(-nieobsadzone(zaDuzo))} za dużo, pozycja ma ${h(godzinyPozycji(zaDuzo))}.`);
      return;
    }
    setWKolejce((n) => n + 1);
    startZapisu(async () => {
      naniesZmiany(istotne);
      const wynik = await powierzWiele({
        dodajKompetencje,
        opis: historia === "cofnij" ? "Cofnięcie w arkuszu" : "Zmiana w arkuszu",
        pozycje: [...Map.groupBy(istotne, (z) => z.zapotrzebowanieId)].map(([zapotrzebowanieId, lista]) => ({
          zapotrzebowanieId,
          zmiany: lista.map(({ prowadzacyId, godziny, bylo }) => ({ prowadzacyId, godziny, bylo })),
        })),
      }).catch(() => ({ ok: false as const, blad: "Nie udało się połączyć z serwerem. Zmiana została wycofana.", kod: undefined }));
      startZapisu(() => {
        setWKolejce((n) => n - 1);
        if (!wynik.ok) {
          if (wynik.kod === "kompetencja") setBrakKompetencji({ zmiany: istotne, opis: wynik.blad });
          else toast.error(wynik.blad);
          return;
        }
        const odwrotne = istotne.map((z) => ({ ...z, bylo: z.godziny, godziny: z.bylo }));
        if (historia === "cofnij") setPonow((x) => [...x, odwrotne]);
        else setCofnij((x) => [...x.slice(-99), odwrotne]);
        if (historia === "nowa") setPonow([]);
      });
    });
  };

  const zmianaKomorki = (r: number, c: number, godziny: number): Zmiana => ({
    zapotrzebowanieId: wiersze[r]!.id,
    prowadzacyId: kolumny[c]!.id,
    bylo: wartoscKomorki(wiersze[r]!, kolumny[c]!.id),
    godziny,
  });
  const komorkiZaznaczenia = () => {
    const lista: Punkt[] = [];
    for (let r = zazn.r0; r <= zazn.r1; r++) for (let c = zazn.c0; c <= zazn.c1; c++) if (wiersze[r] && kolumny[c]) lista.push({ r, c });
    return lista;
  };
  const wrocDoSiatki = () => ramka.current?.focus({ preventScroll: true });

  const zatwierdzEdycje = (dr: number, dc: number) => {
    if (!edycja || !edytuje.current) return;
    const n = liczbaZKomorki(edycja.tekst);
    if (n === null) {
      toast.error("Liczba godzin musi być liczbą całkowitą");
      return;
    }
    edytuje.current = false;
    setEdycja(null);
    zapisz([zmianaKomorki(akt.r, akt.c, n)]);
    przejdz({ r: akt.r + dr, c: akt.c + dc });
    wrocDoSiatki();
  };

  const rozpocznijEdycje = (tekst?: string) => {
    if (!wiersz || !osoba) return;
    if (zablokowany(wiersz)) {
      setTryb({ pozycja: wiersz });
      return;
    }
    przejdz(akt);
    const obecna = wartoscKomorki(wiersz, osoba.id);
    edytuje.current = true;
    setEdycja({ tekst: tekst ?? (obecna ? String(obecna) : ""), zKlawiatury: tekst !== undefined });
  };

  const zHistorii = (kierunek: "cofnij" | "ponow") => {
    const stos = kierunek === "cofnij" ? cofnij : ponow;
    const ostatnie = stos.at(-1);
    if (!ostatnie || wKolejce) return;
    (kierunek === "cofnij" ? setCofnij : setPonow)((x) => x.slice(0, -1));
    zapisz(ostatnie, { historia: kierunek });
  };

  const skok = (dr: number, dc: number): Punkt => {
    const { r, c } = akt;
    if (dr) return { r: dr > 0 ? wiersze.length - 1 : 0, c };
    return { r, c: dc > 0 ? kolumny.length - 1 : 0 };
  };

  const onKlawisz = (e: KeyboardEvent) => {
    if (edycja || !wiersz || !osoba) return;
    const mod = e.metaKey || e.ctrlKey;
    const STRZALKI: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const ruch = STRZALKI[e.key];
    if (ruch) {
      e.preventDefault();
      przejdz(mod ? skok(...ruch) : { r: akt.r + ruch[0], c: akt.c + ruch[1] }, e.shiftKey);
      return;
    }
    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault();
      zHistorii(e.shiftKey ? "ponow" : "cofnij");
    } else if (mod && e.key.toLowerCase() === "y") {
      e.preventDefault();
      zHistorii("ponow");
    } else if (mod && e.key.toLowerCase() === "d") {
      e.preventDefault();
      zapisz(komorkiZaznaczenia().filter(({ r }) => r > zazn.r0).map(({ r, c }) => zmianaKomorki(r, c, wartoscKomorki(wiersze[zazn.r0]!, kolumny[c]!.id))));
    } else if (mod && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setKotwica({ r: 0, c: 0 });
      setAktywna({ r: wiersze.length - 1, c: kolumny.length - 1 });
    } else if (mod || e.altKey) return;
    else if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      rozpocznijEdycje();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      zapisz(komorkiZaznaczenia().map(({ r, c }) => zmianaKomorki(r, c, 0)));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      przejdz({ r: akt.r, c: e.key === "Home" ? 0 : kolumny.length - 1 }, e.shiftKey);
    } else if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      const strona = Math.floor((okno.h - HW) / RH) - 1;
      przejdz({ r: akt.r + (e.key === "PageDown" ? strona : -strona), c: akt.c }, e.shiftKey);
    } else if (/^\d$/.test(e.key)) {
      e.preventDefault();
      rozpocznijEdycje(e.key);
    }
  };

  const kopiuj = (e: ClipboardEvent, wytnij: boolean) => {
    if (edycja || !wiersze.length) return;
    e.preventDefault();
    const dane = wiersze.slice(zazn.r0, zazn.r1 + 1).map((p) => kolumny.slice(zazn.c0, zazn.c1 + 1).map((o) => wartoscKomorki(p, o.id) || ""));
    e.clipboardData.setData("text/plain", doTsv(dane));
    if (wytnij) zapisz(komorkiZaznaczenia().map(({ r, c }) => zmianaKomorki(r, c, 0)));
  };

  const wklej = (e: ClipboardEvent) => {
    if (edycja || !wiersze.length) return;
    e.preventDefault();
    const dane = zTsv(e.clipboardData.getData("text/plain"));
    const jedna = dane.length === 1 && dane[0]!.length === 1;
    const zmiany: Zmiana[] = [];
    const cele = jedna
      ? komorkiZaznaczenia().map((p) => ({ ...p, tekst: dane[0]![0]! }))
      : dane.flatMap((w, i) => w.map((tekst, j) => ({ r: zazn.r0 + i, c: zazn.c0 + j, tekst })));
    for (const { r, c, tekst } of cele) {
      if (!wiersze[r] || !kolumny[c]) continue;
      const n = liczbaZKomorki(tekst);
      if (n === null) {
        toast.error(`Nie wklejono danych: „${tekst.slice(0, 30)}” nie jest liczbą godzin.`);
        return;
      }
      zmiany.push(zmianaKomorki(r, c, n));
    }
    zapisz(zmiany);
    if (!jedna) {
      setKotwica({ r: zazn.r0, c: zazn.c0 });
      setAktywna({ r: Math.min(wiersze.length - 1, zazn.r0 + dane.length - 1), c: Math.min(kolumny.length - 1, zazn.c0 + dane[0]!.length - 1) });
    }
  };

  const punktMyszy = (e: PointerEvent): Punkt | null => {
    const b = ramka.current!.getBoundingClientRect();
    const [x, y] = [e.clientX - b.left - LEWA, e.clientY - b.top - HW];
    if (x < 0 || y < 0 || x > ramka.current!.clientWidth - LEWA || y > ramka.current!.clientHeight - HW) return null;
    const p = { r: Math.floor((y + ramka.current!.scrollTop) / RH), c: Math.floor((x + ramka.current!.scrollLeft) / CW) };
    return wiersze[p.r] && kolumny[p.c] ? p : null;
  };

  const zaznaczone = komorkiZaznaczeniaSuma();
  function komorkiZaznaczeniaSuma() {
    let suma = 0;
    let ile = 0;
    for (let r = zazn.r0; r <= zazn.r1; r++) {
      for (const x of wiersze[r]?.powierzenia ?? []) {
        const c = kolumnaOsoby.get(x.prowadzacyId);
        if (c === undefined || c < zazn.c0 || c > zazn.c1) continue;
        suma += x.godziny;
        ile++;
      }
    }
    return { suma, ile };
  }

  const widoczneKolumny = kolumny.slice(c0, c1);
  const opisKolumny = (osobaId: number, opis: (typeof opisy)[number]) => {
    const o = indeks.osoby.get(osobaId)!;
    const g = indeks.godziny.get(osobaId)!;
    const r = o.rozliczenie;
    switch (opis) {
      case "Katedra": return o.katedra ?? "";
      case "Pensum": return r?.pensum ?? "";
      case "Limit": return r?.limit ?? "";
      case "Zima": return g.zimowy || "";
      case "Lato": return g.letni || "";
      case "Razem": return g.razem || "";
      case "Różnica": return r ? `${g.razem > r.pensum ? "+" : ""}${g.razem - r.pensum}` : "";
    }
  };
  const tonRoznicy = (osobaId: number) => {
    const o = indeks.osoby.get(osobaId)!;
    return { brak: "text-warning", zgoda: "bg-warning/15 text-warning", limit: "bg-destructive/15 text-destructive", pelne: "text-success", umowa: "" }[stanPensum(o.rozliczenie, indeks.godziny.get(osobaId)!.razem).rodzaj];
  };

  return (
    <Strona
      tytul="Arkusz obsady"
      opis={`${zakres === "oba" ? `Rok ${semestr.rok}` : `Semestr ${semestr.oznaczenie}`}, ${odmiana(wiersze.length, "pozycja", "pozycje", "pozycji")}, ${odmiana(kolumny.length, "osoba", "osoby", "osób")}`}
      akcje={
        <>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
            {wKolejce ? <><Spinner className="size-3.5" />{offline ? `Czeka na sieć: ${wKolejce}` : "Zapisywanie…"}</> : <><CheckIcon className="size-3.5" />Zapisano</>}
          </span>
          <Button variant="ghost" size="icon" aria-label="Cofnij" disabled={!cofnij.length || zapisuje} onClick={() => zHistorii("cofnij")}><Undo2Icon /></Button>
          <Button variant="ghost" size="icon" aria-label="Ponów" disabled={!ponow.length || zapisuje} onClick={() => zHistorii("ponow")}><Redo2Icon /></Button>
          <Popover>
            <PopoverTrigger render={<Button variant="ghost" size="icon" aria-label="Skróty klawiszowe" />}><KeyboardIcon /></PopoverTrigger>
            <PopoverContent align="end" className="w-96">
              <PopoverHeader><PopoverTitle>Skróty klawiszowe</PopoverTitle></PopoverHeader>
              <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-sm">
                {SKROTY.map(([k, o]) => (
                  <div key={k} className="contents"><dt><Kbd>{k}</Kbd></dt><dd className="text-muted-foreground">{o}</dd></div>
                ))}
              </dl>
            </PopoverContent>
          </Popover>
          <a href={`/api/eksport/arkusz?semestr=${semestr.id}`} download className={buttonVariants({ variant: "outline" })}>
            <DownloadIcon data-icon="inline-start" />Pobierz XLSX
          </a>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <Wybor etykieta="Semestry" opcje={SEMESTRY} wartosc={zakres} onZmiana={(z) => { setZakres(z); setPlanId(null); }} />
        <WyborZListy className="w-60" placeholder="Wszystkie plany" wartosc={planId} onZmiana={setPlanId}
          opcje={obsada.plany.filter((p) => zakres === "oba" || p.semestrId === semestr.id).map((p) => ({ value: p.id, label: nazwaPlanu(p), opis: p.kierunek }))} />
        <Szukaj wartosc={kurs} onZmiana={setKurs} placeholder="Kurs" />
        <Szukaj wartosc={szukanaOsoba} onZmiana={setSzukanaOsoba} placeholder="Prowadzący" />
        <Wybor etykieta="Katedra" wartosc={katedra} onZmiana={setKatedra}
          opcje={[{ value: "wszystkie", label: "Wszystkie katedry" }, ...katedry.map((k) => ({ value: k, label: k })), { value: "bez", label: "Bez katedry" }]} />
        <Field orientation="horizontal" className="w-auto"><Switch id="braki" checked={tylkoBraki} onCheckedChange={setTylkoBraki} /><FieldLabel htmlFor="braki" className="font-normal">Tylko braki</FieldLabel></Field>
        <Field orientation="horizontal" className="w-auto"><Switch id="z-godzinami" checked={tylkoZGodzinami} onCheckedChange={setTylkoZGodzinami} /><FieldLabel htmlFor="z-godzinami" className="font-normal">Tylko osoby z godzinami</FieldLabel></Field>
      </div>

      <div className="flex min-h-0 flex-col overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 border-b px-3 py-1 text-sm">
          {wiersz && osoba ? (
            <>
              <span className="min-w-0 flex-1 truncate" aria-live="polite">
                <strong className="font-medium">{wiersz.kurs} ({wiersz.forma})</strong>
                <span className="text-muted-foreground"> × </span>
                {nazwa(osoba)}: {h(wartoscKomorki(wiersz, osoba.id))}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {nieobsadzone(wiersz) ? `brakuje ${h(nieobsadzone(wiersz))}` : "obsadzone"}; osoba: {h(indeks.godziny.get(osoba.id)!.razem)}, {stanPensum(osoba.rozliczenie, indeks.godziny.get(osoba.id)!.razem).opis}
              </span>
              <Button size="sm" variant="ghost" onClick={() => {
                const ma = wiersz.powierzenia.find((x) => x.prowadzacyId === osoba.id);
                setNotatka({ pozycja: wiersz, osobaId: ma ? osoba.id : undefined, tekst: (ma ? ma.notatka : wiersz.notatka) ?? "" });
              }}><StickyNoteIcon data-icon="inline-start" />Notatka</Button>
              <Button size="sm" variant="ghost" onClick={() => setTryb({ pozycja: wiersz })}><UsersRoundIcon data-icon="inline-start" />Zmień obsadę</Button>
            </>
          ) : <span className="text-muted-foreground">Brak pozycji spełniających kryteria.</span>}
        </div>

        <div
          ref={ramka}
          tabIndex={0}
          role="application"
          aria-label="Arkusz obsady: wiersze to kursy, kolumny to prowadzący. Strzałki zmieniają komórkę, cyfry wpisują godziny."
          className="relative h-[max(24rem,calc(100svh-15.5rem))] overflow-auto overscroll-contain outline-none select-none"
          onKeyDown={onKlawisz}
          onCopy={(e) => kopiuj(e, false)}
          onCut={(e) => kopiuj(e, true)}
          onPaste={wklej}
          onPointerDown={(e) => {
            if (e.button !== 0 || (e.target as HTMLElement).closest("input,button,a")) return;
            const p = punktMyszy(e);
            if (!p) return;
            if (edycja) zatwierdzEdycje(0, 0);
            if (e.pointerType === "mouse") ciagnie.current = true;
            przejdz(p, e.shiftKey);
          }}
          onPointerMove={(e) => {
            if (!ciagnie.current || e.buttons !== 1) { ciagnie.current = false; return; }
            const p = punktMyszy(e);
            if (p && (p.r !== akt.r || p.c !== akt.c)) przejdz(p, true);
          }}
          onPointerUp={() => { ciagnie.current = false; }}
          onDoubleClick={(e) => { if (punktMyszy(e as unknown as PointerEvent)) rozpocznijEdycje(); }}
        >
          <div className="relative" style={{ width: LEWA + kolumny.length * CW, height: HW + wiersze.length * RH }}>
            <div className="sticky top-0 z-20 bg-card" style={{ height: HW, width: LEWA + kolumny.length * CW }}>
              <div className="sticky left-0 z-10 flex flex-col border-r border-b bg-card text-xs text-muted-foreground" style={{ width: LEWA, height: HW }}>
                <div className="flex flex-1 items-end justify-between p-2">
                  <Button variant="outline" size="xs" onClick={() => setPelnyNaglowek((x) => !x)}>
                    {pelnyNaglowek ? <ChevronsDownUpIcon data-icon="inline-start" /> : <ChevronsUpDownIcon data-icon="inline-start" />}
                    {pelnyNaglowek ? "Zwiń nagłówek" : "Rozwiń nagłówek"}
                  </Button>
                </div>
                {opisy.map((o, i) => (
                  <div key={o} className="flex h-[18px] items-center px-2">
                    {i === opisy.length - 1 && !waski ? (
                      <span className="flex flex-1 font-medium text-foreground">
                        <span className="w-[116px]">Plan</span><span className="flex-1">Kurs</span>
                        <span className="w-9 text-center">F</span><span className="w-11 text-right">Grupy</span><span className="w-12 text-right">Godz.</span><span className="w-12 text-right">Brak</span>
                        <span className="w-16 text-right font-normal text-muted-foreground">{o}</span>
                      </span>
                    ) : <span className="flex-1 text-right">{o}</span>}
                  </div>
                ))}
              </div>
              {widoczneKolumny.map((o, i) => {
                const c = c0 + i;
                return (
                  <div key={o.id} className={cn("absolute top-0 flex flex-col border-r border-b text-center text-[11px] tabular-nums", c >= zazn.c0 && c <= zazn.c1 && "bg-muted")} style={{ left: LEWA + c * CW, width: CW, height: HW }} title={nazwa(o)}>
                    <div className="flex h-31 items-end justify-center overflow-hidden pb-1.5">
                      <span className="max-h-29 rotate-180 truncate text-xs leading-tight font-medium [writing-mode:vertical-rl]">{nazwiskoImie(o)}</span>
                    </div>
                    {opisy.map((opis) => (
                      <span key={opis} className={cn("h-[18px] truncate px-0.5 leading-[18px]", opis === "Razem" ? "font-semibold" : "text-muted-foreground", opis === "Różnica" && tonRoznicy(o.id))}>
                        {opisKolumny(o.id, opis)}
                      </span>
                    ))}
                  </div>
                );
              })}
            </div>

            {wiersze.slice(r0, r1).map((p, i) => {
              const r = r0 + i;
              const brak = nieobsadzone(p);
              const plan = indeks.plany.get(p.planId)!;
              const zamkniety = Boolean(plan.dataZatwierdzenia);
              return (
                <div key={p.id} className={cn("absolute left-0 border-b", zamkniety && "bg-muted/50")} style={{ top: HW + r * RH, height: RH, width: LEWA + kolumny.length * CW, backgroundImage: `repeating-linear-gradient(to right, transparent 0 ${CW - 1}px, var(--border) ${CW - 1}px ${CW}px)`, backgroundPositionX: LEWA }}>
                  <div className={cn("sticky left-0 z-10 flex h-full items-center border-r bg-card px-2 text-xs", zamkniety && "bg-muted", r >= zazn.r0 && r <= zazn.r1 && "bg-muted")} style={{ width: LEWA }} title={`${p.kurs} (${p.kod}), ${nazwaPlanu(plan)}${zamkniety ? ", plan zatwierdzony" : ""}`}>
                    {waski ? null : <span className="w-[116px] shrink-0 truncate pr-2 text-muted-foreground">{`${plan.skrot} ${plan.stopien} · sem. ${plan.etap}`}</span>}
                    <span className="min-w-0 flex-1 truncate font-medium">{p.kurs}{p.notatka ? <StickyNoteIcon className="ml-1 inline size-3 text-warning" aria-label="Ma notatkę" /> : null}</span>
                    <span className="w-9 shrink-0 text-center text-muted-foreground">{p.forma}</span>
                    {waski ? null : <><span className="w-11 shrink-0 text-right tabular-nums">{p.grupy}</span><span className="w-12 shrink-0 text-right tabular-nums">{godzinyPozycji(p)}</span></>}
                    <span className={cn("w-12 shrink-0 text-right tabular-nums", brak ? "font-semibold text-warning" : "text-muted-foreground")}>{brak || "–"}</span>
                    {waski ? null : <span className="w-16" />}
                  </div>
                  {(obsada.kompetencje[p.kursId] ?? []).map((id) => {
                    const c = kolumnaOsoby.get(id);
                    if (c === undefined || c < c0 || c >= c1) return null;
                    return <span key={`k${id}`} className="absolute inset-y-0 bg-primary/7" style={{ left: LEWA + c * CW, width: CW - 1 }} />;
                  })}
                  {p.powierzenia.map((x) => {
                    const c = kolumnaOsoby.get(x.prowadzacyId);
                    if (c === undefined || c < c0 || c >= c1) return null;
                    return (
                      <span key={x.prowadzacyId} title={x.notatka ?? undefined} className={cn("absolute inset-y-0 flex items-center justify-end px-1.5 text-sm tabular-nums", x.id < 0 && "text-muted-foreground")} style={{ left: LEWA + c * CW, width: CW - 1 }}>
                        {x.godziny}
                        {x.notatka ? <span className="absolute top-0 right-0 border-4 border-t-warning border-r-warning border-b-transparent border-l-transparent" /> : null}
                      </span>
                    );
                  })}
                </div>
              );
            })}

            {wiersz && osoba ? (
              <>
                {zazn.r0 !== zazn.r1 || zazn.c0 !== zazn.c1 ? (
                  <div className="pointer-events-none absolute border border-primary bg-primary/10" style={{ top: HW + zazn.r0 * RH, left: LEWA + zazn.c0 * CW - 1, width: (zazn.c1 - zazn.c0 + 1) * CW + 1, height: (zazn.r1 - zazn.r0 + 1) * RH }} />
                ) : null}
                <div className="pointer-events-none absolute ring-2 ring-primary ring-inset" style={{ top: HW + akt.r * RH - 1, left: LEWA + akt.c * CW - 1, width: CW + 1, height: RH + 1 }}>
                  {edycja ? (
                    <input
                      autoFocus
                      inputMode="numeric"
                      aria-label={`${wiersz.kurs} (${wiersz.forma}), ${nazwa(osoba)}`}
                      className="pointer-events-auto size-full bg-background px-1.5 text-right text-sm tabular-nums ring-2 ring-primary outline-none ring-inset"
                      value={edycja.tekst}
                      onChange={(e) => setEdycja({ ...edycja, tekst: e.target.value })}
                      onBlur={() => zatwierdzEdycje(0, 0)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        const ruch = ({ Enter: [e.shiftKey ? -1 : 1, 0], Tab: [0, e.shiftKey ? -1 : 1], ...(edycja.zKlawiatury && { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }) } as Record<string, [number, number]>)[e.key];
                        if (ruch) { e.preventDefault(); zatwierdzEdycje(...ruch); }
                        if (e.key === "Escape") { edytuje.current = false; setEdycja(null); wrocDoSiatki(); }
                      }}
                    />
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-xs text-muted-foreground tabular-nums">
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm border bg-primary/15" />osoba może prowadzić kurs</span>
          <span>{zaznaczone.ile > 1 ? `Komórki: ${zaznaczone.ile}, suma: ${h(zaznaczone.suma)}` : `Brak w widocznych pozycjach: ${h(wiersze.reduce((s, p) => s + nieobsadzone(p), 0))}`}</span>
        </div>
      </div>

      <DialogObsady indeks={indeks} tryb={tryb} onZamknij={() => setTryb(null)} />
      <AlertDialog open={brakKompetencji !== null} onOpenChange={(o) => !o && setBrakKompetencji(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Dodać kurs do listy prowadzącego?</AlertDialogTitle>
            <AlertDialogDescription>{brakKompetencji?.opis} Możesz dodać kurs do listy tej osoby i od razu zapisać godziny.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            <Button onClick={() => { const b = brakKompetencji!; setBrakKompetencji(null); zapisz(b.zmiany, { dodajKompetencje: true }); }}>Dodaj i zapisz</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={notatka !== null} onOpenChange={(o) => !o && setNotatka(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Notatka</DialogTitle>
            <DialogDescription>
              {notatka ? `${notatka.pozycja.kurs} (${notatka.pozycja.forma})${notatka.osobaId ? `, ${nazwa(indeks.osoby.get(notatka.osobaId)!)}` : ", cała pozycja"}` : ""}
            </DialogDescription>
          </DialogHeader>
          <Textarea rows={5} aria-label="Treść notatki" value={notatka?.tekst ?? ""} onChange={(e) => notatka && setNotatka({ ...notatka, tekst: e.target.value })} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotatka(null)}>Anuluj</Button>
            <Button disabled={zapisujeNotatke} onClick={() => wykonajNotatke(() => zapiszNotatke({ zapotrzebowanieId: notatka!.pozycja.id, prowadzacyId: notatka!.osobaId, notatka: notatka!.tekst }), () => setNotatka(null))}>Zapisz notatkę</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Strona>
  );
}
