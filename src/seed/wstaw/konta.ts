import * as schema from "../../db/schema";
import { konta } from "../data/konta";
import type { Indeks, Tx } from "./wspolne";

export async function wstawKonta(tx: Tx, { prowadzacyId }: { prowadzacyId: Indeks<number> }) {
  await tx.insert(schema.kontoUzytkownika).values(
    konta.map((k) => ({
      login: k.login,
      role: k.role,
      aktywne: k.aktywne ?? true,
      prowadzacyId: k.prowadzacy ? prowadzacyId.get(k.prowadzacy) : null,
    })),
  );
}
