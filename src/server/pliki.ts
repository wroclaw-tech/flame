import "server-only";
import type { Konto, Rola } from "@/lib/typy";
import { odczytajSesje } from "./sesja";

export const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const plik = (tresc: Uint8Array | string, nazwa: string, typ: string) =>
  new Response(tresc as BodyInit, {
    headers: {
      "content-type": typ,
      "content-disposition": `attachment; filename="${nazwa}"`,
      "cache-control": "private, no-store",
    },
  });

export const blad = (tresc: string, status = 400) => Response.json({ blad: tresc }, { status });

export async function zUprawnieniem(role: Rola[]): Promise<Konto | Response> {
  const sesja = await odczytajSesje();
  if (sesja.stan !== "ok") return blad("Zaloguj się.", 401);
  return role.some((r) => sesja.konto.role.includes(r)) ? sesja.konto : blad("Brak uprawnień.", 403);
}
