"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { Wynik } from "@/lib/typy";

export function useAkcja() {
  const [trwa, start] = useTransition();
  const wykonaj = <T,>(akcja: () => Promise<Wynik<T>>, poSukcesie?: (dane: T) => void, poBledzie?: (w: Extract<Wynik, { ok: false }>) => boolean | void) =>
    start(async () => {
      const wynik = await akcja().catch(
        (): Wynik<T> => ({ ok: false, blad: "Nie udało się połączyć z serwerem. Spróbuj ponownie." }),
      );
      start(() => {
        if (!wynik.ok) {
          if (!poBledzie?.(wynik)) toast.error(wynik.blad);
          return;
        }
        if (wynik.komunikat) toast.success(wynik.komunikat);
        poSukcesie?.(wynik.dane);
      });
    });
  return [trwa, wykonaj] as const;
}
