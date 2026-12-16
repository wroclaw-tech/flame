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
import { daneDemo } from "./data";
import { wczytajObsade } from "./obsada";
import { wypiszScenariusze } from "./scenariusze";

const LOGOWANIE = new Set<unknown>([schema.user, schema.session, schema.account, schema.verification]);

async function wyczysc(tx: Tx) {
  const tabele = Object.values<unknown>(schema)
    .filter((obiekt): obiekt is PgTable => is(obiekt, PgTable) && !LOGOWANIE.has(obiekt))
    .map((tabela) => `"${getTableName(tabela)}"`);
  await tx.execute(sql.raw(`truncate table ${tabele.join(", ")} restart identity cascade`));
}

try {
  const dane = process.argv.includes("--demo") ? daneDemo : await wczytajObsade();
  await db.transaction(async (tx) => {
    await wyczysc(tx);
    const program = await wstawProgram(tx, dane);
    const kalendarz = await wstawKalendarz(tx, dane);
    const { prowadzacyId } = await wstawProwadzacych(tx, dane, { ...program, ...kalendarz });
    const { powierzenieId } = await wstawPowierzenia(tx, dane, { ...program, ...kalendarz, prowadzacyId });
    await wstawPropozycje(tx, dane, { ...program, ...kalendarz, prowadzacyId, powierzenieId });
    await wstawKonta(tx, dane, { ...program, prowadzacyId });
  });
  console.log("Dane zostały wczytane.");
  await wypiszScenariusze();
} catch (blad) {
  console.error(blad instanceof Error ? blad.message : blad);
  process.exitCode = 1;
} finally {
  await client.end();
}
