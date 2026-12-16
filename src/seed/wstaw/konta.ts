import * as schema from "../../db/schema";
import type { Dane } from "../dane";
import type { Indeks, Tx } from "./wspolne";

type Klucze = { prowadzacyId: Indeks<number>; wydzialId: Indeks<number> };

export async function wstawKonta(tx: Tx, { konta }: Dane, { prowadzacyId, wydzialId }: Klucze) {
  await tx.insert(schema.kontoUzytkownika).values(
    konta.map((k) => ({
      login: k.login,
      adresEmail: `${k.login}@flame.test`,
      role: k.role,
      aktywne: k.aktywne ?? true,
      prowadzacyId: k.prowadzacy ? prowadzacyId.get(k.prowadzacy) : null,
      wydzialId: k.wydzial ? wydzialId.get(k.wydzial) : null,
    })),
  );
}
