import "server-only";
import { asc, eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import { db, type Tx } from "@/db/client";
import { wiadomosc } from "@/db/schema";
import { kartaXlsx } from "./karty";

type Nowa = Omit<typeof wiadomosc.$inferInsert, "status" | "blad" | "wyslano" | "utworzono">;

export const adresAplikacji = () => process.env.BETTER_AUTH_URL || "http://localhost:3000";
export const linkPropozycji = (token: string) => `${adresAplikacji()}/propozycja/${token}`;
export const pocztaWlaczona = () => Boolean(process.env.SMTP_URL);

export async function zakolejkuj(tx: Tx, wiadomosci: Nowa[]) {
  if (wiadomosci.length) await tx.insert(wiadomosc).values(wiadomosci);
}

export async function wyslijOczekujace() {
  if (!process.env.SMTP_URL) return;
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  for (;;) {
    const wyslano = await db.transaction(async (tx) => {
      const [w] = await tx
        .select()
        .from(wiadomosc)
        .where(eq(wiadomosc.status, "oczekuje"))
        .orderBy(asc(wiadomosc.id))
        .limit(1)
        .for("update", { skipLocked: true });
      if (!w) return false;
      try {
        if (w.adresat.endsWith(".test")) throw new Error("Adres testowy, wiadomości nie wysłano.");
        const karta =
          w.rodzaj === "kartaPowierzen" && w.prowadzacyId && w.semestrId
            ? await kartaXlsx(w.prowadzacyId, w.semestrId)
            : null;
        await transport.sendMail({
          from: process.env.SMTP_NADAWCA,
          to: w.adresat,
          subject: w.temat,
          text: w.tresc,
          attachments: karta ? [{ filename: karta.nazwa, content: karta.plik }] : undefined,
        });
        await tx.update(wiadomosc).set({ status: "wyslana", wyslano: new Date() }).where(eq(wiadomosc.id, w.id));
      } catch (e) {
        const blad = e instanceof Error ? e.message : String(e);
        await tx.update(wiadomosc).set({ status: "blad", blad }).where(eq(wiadomosc.id, w.id));
      }
      return true;
    });
    if (!wyslano) return;
  }
}
