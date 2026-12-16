"use server";

import { and, eq, ne, or, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";
import { kontoUzytkownika, zapotrzebowanie, zgloszenieDorobieniaGrupy } from "@/db/schema";
import { akcja } from "../akcja";
import { BladReguly } from "../blad";
import { CIASTKO_SEMESTRU } from "../sesja";

const id = z.number().int();

export async function wybierzSemestr(semestrId: number) {
  (await cookies()).set(CIASTKO_SEMESTRU, String(Math.trunc(Number(semestrId)) || ""), {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    path: "/",
  });
}

export const zapiszKonto = akcja(
  z.object({
    id: id.optional(),
    login: z.string().trim().min(2, "Podaj login").max(100),
    adresEmail: z.email("Podaj poprawny adres e-mail").max(200),
    role: z
      .array(z.enum(["osobaDokonujacaPowierzen", "prowadzacy", "pracownikDzialuKsztalcenia", "administrator"]))
      .min(1, "Wybierz co najmniej jedną rolę"),
    aktywne: z.boolean(),
    wydzialId: id.nullable(),
    prowadzacyId: id.nullable(),
  }),
  ["administrator"],
  async ({ id: kontoId, ...dane }, { tx, konto, zapisz }) => {
    const wartosci = { ...dane, adresEmail: dane.adresEmail.toLowerCase() };
    if (dane.role.includes("osobaDokonujacaPowierzen") && !dane.wydzialId) {
      throw new BladReguly("Osoba dokonująca powierzeń musi mieć przypisany wydział.");
    }
    if (dane.role.includes("prowadzacy") && !dane.prowadzacyId) {
      throw new BladReguly("Wskaż prowadzącego, do którego należy konto.");
    }
    if (kontoId === konto.id && (!dane.aktywne || !dane.role.includes("administrator"))) {
      throw new BladReguly("Nie możesz odebrać sobie roli administratora ani wyłączyć własnego konta.");
    }
    const [zajete] = await tx
      .select({ login: kontoUzytkownika.login })
      .from(kontoUzytkownika)
      .where(
        and(
          kontoId ? ne(kontoUzytkownika.id, kontoId) : undefined,
          or(
            eq(kontoUzytkownika.login, dane.login),
            sql`lower(${kontoUzytkownika.adresEmail}) = ${wartosci.adresEmail}`,
            dane.prowadzacyId ? eq(kontoUzytkownika.prowadzacyId, dane.prowadzacyId) : undefined,
          ),
        ),
      );
    if (zajete) throw new BladReguly(`Login, adres albo prowadzący jest już użyty w koncie ${zajete.login}.`);
    if (kontoId) await tx.update(kontoUzytkownika).set(wartosci).where(eq(kontoUzytkownika.id, kontoId));
    else await tx.insert(kontoUzytkownika).values(wartosci);
    await zapisz("Konta", `${kontoId ? "Zmieniono" : "Utworzono"} konto ${dane.login}`);
    return { komunikat: "Konto zostało zapisane" };
  },
);

export const zglosPotrzebeGrupy = akcja(
  z.object({
    zapotrzebowanieId: id,
    liczbaGrup: z.number("Podaj liczbę grup").int().min(1, "Podaj liczbę grup").max(50),
    uzasadnienie: z.string().trim().min(10, "Uzasadnij potrzebę (co najmniej 10 znaków)").max(2000),
  }),
  ["pracownikDzialuKsztalcenia"],
  async (dane, { tx, zapisz }) => {
    const [z0] = await tx.select().from(zapotrzebowanie).where(eq(zapotrzebowanie.id, dane.zapotrzebowanieId));
    if (!z0) throw new BladReguly("Wybierz formę zajęć z listy.");
    await tx.insert(zgloszenieDorobieniaGrupy).values(dane);
    await zapisz("Zgłoszenie grupy", `Potrzebne grupy: ${dane.liczbaGrup}. ${dane.uzasadnienie}`);
    return { komunikat: "Zgłoszenie zostało wysłane" };
  },
);

export const odrzucZgloszenie = akcja(
  z.object({ id, odpowiedz: z.string().trim().min(10, "Uzasadnij odrzucenie (co najmniej 10 znaków)").max(2000) }),
  ["osobaDokonujacaPowierzen"],
  async ({ id: zgloszenieId, odpowiedz }, { tx, wydzialId, zapisz }) => {
    const zmienione = await tx.execute(sql`
      update zgloszenie_dorobienia_grupy g set status = 'odrzucone', odpowiedz = ${odpowiedz}
      from zapotrzebowanie z
      join plan_powierzen pp on pp.id = z.plan_powierzen_id
      join instancja_planu i on i.id = pp.instancja_planu_id
      join plan_studiow ps on ps.id = i.plan_studiow_id
      join kierunek k on k.id = ps.kierunek_id
      where g.id = ${zgloszenieId} and z.id = g.zapotrzebowanie_id and k.wydzial_id = ${wydzialId} and g.status = 'oczekujace'
      returning g.id
    `);
    if (!zmienione.length) throw new BladReguly("To zgłoszenie zostało już rozpatrzone.", "konflikt");
    await zapisz("Zgłoszenie grupy", `Odrzucono: ${odpowiedz}`);
    return { komunikat: "Zgłoszenie zostało odrzucone" };
  },
);
