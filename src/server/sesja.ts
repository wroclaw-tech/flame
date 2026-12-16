import "server-only";
import { eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { kontoUzytkownika, prowadzacy, wydzial } from "@/db/schema";
import { auth } from "@/lib/auth";
import type { Konto, Rola } from "@/lib/typy";
import { pobierzSemestry } from "./kalendarz";

export const CIASTKO_SEMESTRU = "flame_semestr";

type Sesja = { stan: "brakSesji" } | { stan: "brakKonta"; email: string } | { stan: "ok"; konto: Konto };

export async function odczytajSesje(): Promise<Sesja> {
  const sesja = await auth.api.getSession({ headers: await headers() });
  if (!sesja) return { stan: "brakSesji" };
  const { email, name, image } = sesja.user;
  const [wiersz] = await db
    .select({
      id: kontoUzytkownika.id,
      login: kontoUzytkownika.login,
      role: kontoUzytkownika.role,
      prowadzacyId: kontoUzytkownika.prowadzacyId,
      wydzialId: kontoUzytkownika.wydzialId,
      wydzial: wydzial.skrot,
      wydzialNazwa: wydzial.nazwa,
      imie: prowadzacy.imie,
      nazwisko: prowadzacy.nazwisko,
      aktywne: kontoUzytkownika.aktywne,
    })
    .from(kontoUzytkownika)
    .leftJoin(wydzial, eq(wydzial.id, kontoUzytkownika.wydzialId))
    .leftJoin(prowadzacy, eq(prowadzacy.id, kontoUzytkownika.prowadzacyId))
    .where(sql`lower(${kontoUzytkownika.adresEmail}) = ${email.toLowerCase()}`);
  if (!wiersz?.aktywne) return { stan: "brakKonta", email };
  const { imie, nazwisko, aktywne: _, ...konto } = wiersz;
  return {
    stan: "ok",
    konto: { ...konto, email, zdjecie: image ?? null, nazwa: nazwisko ? `${imie} ${nazwisko}` : name },
  };
}

async function zapamietanaSesja() {
  "use cache: private";
  cacheTag("dane");
  cacheLife("minutes");
  return odczytajSesje();
}

export async function wymagajKonta(...role: Rola[]): Promise<Konto> {
  const sesja = await zapamietanaSesja();
  if (sesja.stan === "brakSesji") redirect("/logowanie");
  if (sesja.stan === "brakKonta") redirect("/brak-dostepu");
  if (role.length && !role.some((r) => sesja.konto.role.includes(r))) redirect("/pulpit");
  return sesja.konto;
}

export async function wymagajWydzialu(): Promise<Konto & { wydzialId: number }> {
  const konto = await wymagajKonta("osobaDokonujacaPowierzen");
  if (!konto.wydzialId) redirect("/pulpit");
  return { ...konto, wydzialId: konto.wydzialId };
}

export async function wybranySemestr() {
  "use cache: private";
  cacheTag("dane");
  cacheLife("minutes");
  const { semestry, biezacyId } = await pobierzSemestry();
  const zapisany = Number((await cookies()).get(CIASTKO_SEMESTRU)?.value);
  const wybrany = semestry.find((s) => s.id === zapisany) ?? semestry.find((s) => s.id === biezacyId) ?? semestry.at(-1);
  if (!wybrany) throw new Error("W bazie nie ma żadnego semestru. Uruchom bun run db:seed.");
  return { wybrany, semestry, biezacyId };
}
