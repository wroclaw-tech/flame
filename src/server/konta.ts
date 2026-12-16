import "server-only";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { kontoUzytkownika, prowadzacy, wydzial } from "@/db/schema";

export const znajdzKontoPoLoginie = async (login: string) =>
  db.query.kontoUzytkownika.findFirst({ where: eq(kontoUzytkownika.login, login) });

const administratorzy = () =>
  (process.env.FLAME_ADMINI ?? "")
    .split(",")
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);

export async function przygotujKonto(email: string) {
  const adres = email.toLowerCase();
  const istniejace = await db.query.kontoUzytkownika.findFirst({
    where: sql`lower(${kontoUzytkownika.adresEmail}) = ${adres}`,
  });
  if (istniejace) return;
  const osoba = await db.query.prowadzacy.findFirst({
    where: sql`lower(${prowadzacy.adresEmail}) = ${adres}`,
    with: { konto: true },
  });
  if (osoba?.konto) {
    if (!osoba.konto.adresEmail) {
      await db.update(kontoUzytkownika).set({ adresEmail: adres }).where(eq(kontoUzytkownika.id, osoba.konto.id));
    }
    return;
  }
  const role = [
    ...(administratorzy().includes(adres) ? (["administrator"] as const) : []),
    ...(osoba ? (["prowadzacy"] as const) : []),
  ];
  if (!role.length) return;
  await db
    .insert(kontoUzytkownika)
    .values({ login: adres, adresEmail: adres, role, prowadzacyId: osoba?.id, wydzialId: osoba?.wydzialId })
    .onConflictDoNothing();
}

export const kontaTestowe = () =>
  db
    .select({ login: kontoUzytkownika.login, role: kontoUzytkownika.role, wydzial: wydzial.skrot })
    .from(kontoUzytkownika)
    .leftJoin(wydzial, eq(wydzial.id, kontoUzytkownika.wydzialId))
    .where(and(eq(kontoUzytkownika.aktywne, true), isNotNull(kontoUzytkownika.adresEmail)))
    .orderBy(kontoUzytkownika.id)
    .limit(12);
