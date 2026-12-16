"use server";

import { after } from "next/server";
import { updateTag } from "next/cache";
import { db } from "@/db/client";
import type { Wynik } from "@/lib/typy";
import { zdarzenieW } from "../akcja";
import { BladReguly } from "../blad";
import { wczytajPlik, zapiszImport, type Raport } from "../import";
import { wyslijOczekujace } from "../poczta";
import { odczytajSesje } from "../sesja";

class Wycofaj extends Error {
  constructor(readonly raport: Raport) {
    super();
  }
}

export async function importujPlik(formularz: FormData): Promise<Wynik<Raport>> {
  const sesja = await odczytajSesje();
  if (sesja.stan !== "ok" || !sesja.konto.role.includes("osobaDokonujacaPowierzen") || !sesja.konto.wydzialId) {
    return { ok: false, blad: "Nie masz uprawnień do tej operacji." };
  }
  const { konto } = sesja;
  const plik = formularz.get("plik");
  const rokId = Number(formularz.get("rokId"));
  const zapisz = formularz.get("zapisz") === "1";
  if (!(plik instanceof File) || !plik.size) return { ok: false, blad: "Wybierz plik XLSX." };
  try {
    const dane = wczytajPlik(await plik.arrayBuffer());
    const raport = await db.transaction(async (tx) => {
      const wynik = await zapiszImport(tx, konto.wydzialId!, rokId, dane);
      if (!zapisz || wynik.bledy.length) throw new Wycofaj(wynik);
      await zdarzenieW(tx, konto.nazwa, konto.wydzialId, konto.id)(
        "Import",
        `Kursy: ${wynik.kursy}, prowadzący: ${wynik.prowadzacy} (${plik.name})`,
      );
      return { ...wynik, zapisano: true };
    });
    updateTag("dane");
    after(wyslijOczekujace);
    return { ok: true, dane: raport, komunikat: "Dane zostały zaimportowane" };
  } catch (blad) {
    if (blad instanceof Wycofaj) return { ok: true, dane: blad.raport };
    if (blad instanceof BladReguly) return { ok: false, blad: blad.message };
    console.error(blad);
    return { ok: false, blad: "Nie udało się zaimportować pliku." };
  }
}
