import { getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { client, db } from "../db/client";
import * as schema from "../db/schema";
import { wstawKalendarz } from "./wstaw/kalendarz";
import { wstawKonta } from "./wstaw/konta";
import { wstawPowierzenia } from "./wstaw/powierzenia";
import { wstawProgram } from "./wstaw/program";
import { wstawPropozycje } from "./wstaw/propozycje";
import { wstawProwadzacych } from "./wstaw/prowadzacy";
import type { Tx } from "./wstaw/wspolne";

async function wyczysc(tx: Tx) {
  const tabele = Object.values(schema)
    .filter((obiekt) => is(obiekt, PgTable))
    .map((tabela) => `"${getTableName(tabela)}"`);
  await tx.execute(sql.raw(`truncate table ${tabele.join(", ")} restart identity cascade`));
}

try {
  await db.transaction(async (tx) => {
    await wyczysc(tx);
    const program = await wstawProgram(tx);
    const kalendarz = await wstawKalendarz(tx);
    const { prowadzacyId } = await wstawProwadzacych(tx, { ...program, ...kalendarz });
    const { powierzenieId } = await wstawPowierzenia(tx, { ...program, ...kalendarz, prowadzacyId });
    await wstawPropozycje(tx, { ...program, ...kalendarz, prowadzacyId, powierzenieId });
    await wstawKonta(tx, { ...program, prowadzacyId });
  });
  console.log("Dane przykładowe zostały wczytane.");
} finally {
  await client.end();
}
