import type { db } from "../../db/client";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type Indeks<T> = ReturnType<typeof indeks<T>>;

export function indeks<T>(nazwa: string) {
  const mapa = new Map<string, T>();
  return {
    set(klucz: string, wartosc: T) {
      if (mapa.has(klucz)) throw new Error(`${nazwa}: zduplikowany klucz ${klucz}`);
      mapa.set(klucz, wartosc);
    },
    get(klucz: string): T {
      const wartosc = mapa.get(klucz);
      if (wartosc === undefined) throw new Error(`${nazwa}: brak klucza ${klucz}`);
      return wartosc;
    },
  };
}

export const czas = (wartosc: string) => new Date(wartosc);
