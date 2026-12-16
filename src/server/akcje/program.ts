"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@/db/client";
import { etap, etapKurs, formaZajec, kierunek, kurs, planStudiow } from "@/db/schema";
import { akcja } from "../akcja";
import { BladReguly } from "../blad";

const ODP = ["osobaDokonujacaPowierzen" as const];
const id = z.number().int();

async function planWydzialu(tx: Tx, planStudiowId: number, wydzialId: number) {
  const [p] = await tx
    .select({ wydzialId: kierunek.wydzialId, nazwa: kierunek.skrot, stopien: planStudiow.stopien })
    .from(planStudiow)
    .innerJoin(kierunek, eq(kierunek.id, planStudiow.kierunekId))
    .where(eq(planStudiow.id, planStudiowId));
  if (!p) throw new BladReguly("Nie ma takiego planu studiów.");
  if (p.wydzialId !== wydzialId) throw new BladReguly("To program innego wydziału.");
  return `${p.nazwa} ${p.stopien} st.`;
}

export const zapiszKierunek = akcja(
  z.object({
    id: id.optional(),
    nazwa: z.string().trim().min(3, "Podaj nazwę kierunku").max(200),
    skrot: z.string().trim().min(2, "Podaj skrót kierunku").max(20),
  }),
  ODP,
  async ({ id: kierunekId, ...dane }, { tx, wydzialId, zapisz }) => {
    const [zajety] = await tx
      .select({ id: kierunek.id })
      .from(kierunek)
      .where(and(eq(kierunek.wydzialId, wydzialId), eq(kierunek.skrot, dane.skrot), kierunekId ? ne(kierunek.id, kierunekId) : undefined));
    if (zajety) throw new BladReguly("Ten skrót ma już inny kierunek.");
    if (kierunekId) {
      const zmienione = await tx
        .update(kierunek)
        .set(dane)
        .where(and(eq(kierunek.id, kierunekId), eq(kierunek.wydzialId, wydzialId)))
        .returning();
      if (!zmienione.length) throw new BladReguly("Nie ma takiego kierunku.");
    } else await tx.insert(kierunek).values({ ...dane, wydzialId });
    await zapisz("Program studiów", `Kierunek ${dane.nazwa} (${dane.skrot})`);
    return { komunikat: "Kierunek został zapisany" };
  },
);

export const usunKierunek = akcja(z.object({ id }), ODP, async ({ id: kierunekId }, { tx, wydzialId, zapisz }) => {
  const [plan] = await tx.select({ id: planStudiow.id }).from(planStudiow).where(eq(planStudiow.kierunekId, kierunekId)).limit(1);
  if (plan) throw new BladReguly("Kierunek ma plany studiów. Najpierw usuń plany.");
  const [usuniety] = await tx
    .delete(kierunek)
    .where(and(eq(kierunek.id, kierunekId), eq(kierunek.wydzialId, wydzialId)))
    .returning();
  if (!usuniety) throw new BladReguly("Nie ma takiego kierunku.");
  await zapisz("Program studiów", `Usunięto kierunek ${usuniety.nazwa}`);
  return { komunikat: "Kierunek został usunięty" };
});

export const utworzPlanStudiow = akcja(
  z.object({
    kierunekId: id,
    stopien: z.enum(["I", "II"]),
    formaStudiow: z.enum(["stacjonarne", "niestacjonarne"]),
    obowiazujeOd: z.string().trim().min(4, "Podaj, od kiedy plan obowiązuje").max(60),
    etapy: z.number("Podaj liczbę semestrów").int().min(1, "Plan musi mieć co najmniej 1 semestr").max(8, "Plan może mieć najwyżej 8 semestrów"),
  }),
  ODP,
  async ({ etapy, ...dane }, { tx, wydzialId, zapisz }) => {
    const [k] = await tx.select().from(kierunek).where(and(eq(kierunek.id, dane.kierunekId), eq(kierunek.wydzialId, wydzialId)));
    if (!k) throw new BladReguly("Wybierz kierunek swojego wydziału.");
    const [plan] = await tx.insert(planStudiow).values(dane).returning();
    await tx.insert(etap).values(Array.from({ length: etapy }, (_, i) => ({ planStudiowId: plan!.id, numer: i + 1 })));
    await zapisz("Program studiów", `Nowy plan studiów: ${k.skrot} ${dane.stopien} st., od ${dane.obowiazujeOd}`);
    return { dane: plan!.id, komunikat: "Plan studiów został utworzony" };
  },
);

export const usunPlanStudiow = akcja(z.object({ id }), ODP, async ({ id: planId }, { tx, wydzialId, zapisz }) => {
  const nazwa = await planWydzialu(tx, planId, wydzialId);
  const [uzycie] = await tx.execute(sql`select 1 from instancja_planu where plan_studiow_id = ${planId} limit 1`);
  if (uzycie) throw new BladReguly("Plan studiów ma już nabory, więc nie można go usunąć.");
  await tx.delete(planStudiow).where(eq(planStudiow.id, planId));
  await zapisz("Program studiów", `Usunięto plan studiów ${nazwa}`);
  return { komunikat: "Plan studiów został usunięty" };
});

export const zapiszKurs = akcja(
  z.object({
    planStudiowId: id,
    etap: z.number().int().min(1).max(8),
    kursId: id.optional(),
    kod: z.string().trim().min(2, "Podaj kod kursu").max(40),
    nazwa: z.string().trim().min(2, "Podaj nazwę kursu").max(300),
    punktyEcts: z.number("Podaj punkty ECTS").int().min(0).max(60),
    ogolny: z.boolean(),
    formy: z
      .array(
        z.object({
          rodzaj: z.enum(["W", "C", "L", "P", "S"]),
          liczbaGodzin: z.number("Podaj godziny formy zajęć").int("Godziny muszą być liczbą całkowitą").min(1, "Godziny muszą być większe od 0").max(500),
        }),
      )
      .min(1, "Kurs musi mieć co najmniej jedną formę zajęć"),
  }),
  ODP,
  async ({ planStudiowId, etap: numer, kursId, formy, ...dane }, { tx, wydzialId, zapisz }) => {
    const plan = await planWydzialu(tx, planStudiowId, wydzialId);
    const [e] = await tx.select().from(etap).where(and(eq(etap.planStudiowId, planStudiowId), eq(etap.numer, numer)));
    if (!e) throw new BladReguly("Plan studiów nie ma takiego semestru.");
    const [oKodzie] = await tx.select().from(kurs).where(eq(kurs.kod, dane.kod));
    if (oKodzie && kursId && oKodzie.id !== kursId) throw new BladReguly("Inny kurs ma już ten kod.");

    let celId = kursId ?? oKodzie?.id;
    if (celId) {
      const [obcy] = await tx.execute(sql`
        select 1 from etap_kurs ek join etap e on e.id = ek.etap_id join plan_studiow ps on ps.id = e.plan_studiow_id
        join kierunek k on k.id = ps.kierunek_id where ek.kurs_id = ${celId} and k.wydzial_id <> ${wydzialId} limit 1
      `);
      if (obcy && kursId) throw new BladReguly("Kurs jest używany także na innym wydziale, więc nie można go zmienić.");
      if (!kursId && !obcy && oKodzie!.nazwa !== dane.nazwa) {
        throw new BladReguly(`Kod ${dane.kod} ma już kurs „${oKodzie!.nazwa}”.`);
      }
      if (kursId) await tx.update(kurs).set(dane).where(eq(kurs.id, celId));
    } else {
      const [k] = await tx.insert(kurs).values(dane).returning();
      celId = k!.id;
    }
    if (kursId || !oKodzie) {
      const obecne = await tx.select().from(formaZajec).where(eq(formaZajec.kursId, celId));
      for (const f of obecne) {
        const nowa = formy.find((x) => x.rodzaj === f.rodzaj);
        if (nowa?.liczbaGodzin === f.liczbaGodzin) continue;
        const [uzycie] = await tx.execute<{ powierzone: boolean; zatwierdzone: boolean }>(sql`
          select bool_or(pz.id is not null) as powierzone, bool_or(pp.data_zatwierdzenia is not null) as zatwierdzone
          from zapotrzebowanie z join plan_powierzen pp on pp.id = z.plan_powierzen_id
          left join powierzenie_zajec pz on pz.zapotrzebowanie_id = z.id where z.forma_zajec_id = ${f.id}
        `);
        if (uzycie?.powierzone || uzycie?.zatwierdzone) {
          throw new BladReguly(`Forma ${f.rodzaj} ma już powierzone godziny, więc nie można jej zmienić ani usunąć.`);
        }
        if (nowa) await tx.update(formaZajec).set({ liczbaGodzin: nowa.liczbaGodzin }).where(eq(formaZajec.id, f.id));
        else {
          await tx.execute(sql`delete from zapotrzebowanie where forma_zajec_id = ${f.id}`);
          await tx.delete(formaZajec).where(eq(formaZajec.id, f.id));
        }
      }
      const dodane = formy.filter((f) => !obecne.some((o) => o.rodzaj === f.rodzaj));
      if (dodane.length) await tx.insert(formaZajec).values(dodane.map((f) => ({ ...f, kursId: celId })));
    }
    await tx.insert(etapKurs).values({ etapId: e.id, kursId: celId }).onConflictDoNothing();
    await zapisz("Program studiów", `${plan}, sem. ${numer}: ${kursId ? "zmieniono" : "dodano"} kurs ${dane.nazwa}`);
    return { komunikat: "Kurs został zapisany" };
  },
);

export const usunKursZEtapu = akcja(
  z.object({ planStudiowId: id, etap: z.number().int(), kursId: id }),
  ODP,
  async ({ planStudiowId, etap: numer, kursId }, { tx, wydzialId, zapisz }) => {
    const plan = await planWydzialu(tx, planStudiowId, wydzialId);
    const [uzycie] = await tx.execute(sql`
      select 1 from zapotrzebowanie z
      join forma_zajec f on f.id = z.forma_zajec_id and f.kurs_id = ${kursId}
      join plan_powierzen pp on pp.id = z.plan_powierzen_id
      join instancja_planu i on i.id = pp.instancja_planu_id and i.plan_studiow_id = ${planStudiowId}
      limit 1
    `);
    if (uzycie) throw new BladReguly("Kurs jest w planach powierzeń tego programu. Najpierw usuń jego pozycje z planów.");
    await tx.execute(sql`
      delete from etap_kurs ek using etap e
      where e.id = ek.etap_id and e.plan_studiow_id = ${planStudiowId} and e.numer = ${numer} and ek.kurs_id = ${kursId}
    `);
    await tx.execute(sql`
      delete from kurs k where k.id = ${kursId}
        and not exists (select 1 from etap_kurs where kurs_id = k.id)
        and not exists (select 1 from forma_zajec f join zapotrzebowanie z on z.forma_zajec_id = f.id where f.kurs_id = k.id)
        and not exists (select 1 from kompetencja where kurs_id = k.id)
        and not exists (select 1 from preferencja_prowadzacego where kurs_id = k.id)
    `);
    await zapisz("Program studiów", `${plan}, sem. ${numer}: usunięto kurs`);
    return { komunikat: "Kurs został usunięty z semestru" };
  },
);
