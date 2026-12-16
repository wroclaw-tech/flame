import "server-only";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db, type Tx } from "@/db/client";
import { zdarzenie } from "@/db/schema";
import type { Konto, Rola, Wynik } from "@/lib/typy";
import { BladReguly } from "./blad";
import { wyslijOczekujace } from "./poczta";
import { odczytajSesje } from "./sesja";

export type Kontekst = {
  tx: Tx;
  konto: Konto;
  wydzialId: number;
  zapisz: (akcja: string, opis: string) => Promise<void>;
};

export const zdarzenieW =
  (tx: Tx, kto: string, wydzialId: number | null, kontoId: number | null = null) => async (akcja: string, opis: string) => {
    await tx.insert(zdarzenie).values({ akcja, opis, kto, wydzialId, kontoId });
  };

export function akcja<S extends z.ZodType, T = undefined>(
  schemat: S,
  role: Rola[],
  fn: (dane: z.output<S>, kontekst: Kontekst) => Promise<{ dane?: T; komunikat?: string } | void>,
  { tylkoOdczyt = false } = {},
) {
  return async (wejscie: z.input<S>): Promise<Wynik<T | undefined>> => {
    const sesja = await odczytajSesje();
    if (sesja.stan !== "ok") return { ok: false, blad: "Sesja wygasła. Zaloguj się ponownie." };
    const { konto } = sesja;
    if (!role.some((r) => konto.role.includes(r))) return { ok: false, blad: "Nie masz uprawnień do tej operacji." };
    const dane = schemat.safeParse(wejscie);
    if (!dane.success) return { ok: false, blad: dane.error.issues[0]?.message ?? "Nieprawidłowe dane." };
    try {
      const wynik = await db.transaction((tx) =>
        fn(dane.data, {
          tx,
          konto,
          get wydzialId() {
            if (!konto.wydzialId) throw new BladReguly("Konto nie jest przypisane do wydziału.");
            return konto.wydzialId;
          },
          zapisz: zdarzenieW(tx, konto.nazwa, konto.wydzialId, konto.id),
        }),
      );
      if (!tylkoOdczyt) {
        updateTag("dane");
        after(wyslijOczekujace);
      }
      return { ok: true, dane: wynik?.dane, komunikat: wynik?.komunikat };
    } catch (blad) {
      if (blad instanceof BladReguly) return { ok: false, blad: blad.message, kod: blad.kod };
      console.error(blad);
      return { ok: false, blad: "Nie udało się zapisać zmiany. Spróbuj ponownie." };
    }
  };
}
