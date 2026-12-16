import type { NextRequest } from "next/server";
import { kartaXlsx, kartyZip } from "@/server/karty";
import { pobierzSemestry } from "@/server/kalendarz";
import { wczytajObsade } from "@/server/obsada";
import { blad, plik, XLSX, zUprawnieniem } from "@/server/pliki";

export async function GET(zadanie: NextRequest) {
  const konto = await zUprawnieniem(["osobaDokonujacaPowierzen", "prowadzacy"]);
  if (konto instanceof Response) return konto;
  const q = zadanie.nextUrl.searchParams;
  const semestr = (await pobierzSemestry()).semestry.find((s) => s.id === Number(q.get("semestr")));
  if (!semestr) return blad("Wybierz semestr.");
  const osoby = (q.get("osoby") ?? "").split(",").filter(Boolean).map(Number).filter(Number.isInteger);

  const odp = konto.role.includes("osobaDokonujacaPowierzen") && konto.wydzialId;
  const dozwolone = odp
    ? (await wczytajObsade(konto.wydzialId!, semestr.rokId)).osoby.map((o) => o.id)
    : konto.prowadzacyId
      ? [konto.prowadzacyId]
      : [];
  const wybrane = osoby.length ? osoby : dozwolone;
  if (wybrane.some((id) => !dozwolone.includes(id))) return blad("Brak uprawnień.", 403);

  if (wybrane.length === 1) {
    const karta = await kartaXlsx(wybrane[0]!, semestr.id);
    return karta ? plik(new Uint8Array(karta.plik), karta.nazwa, XLSX) : blad("Brak powierzeń w tym semestrze.", 404);
  }
  const zip = await kartyZip(wybrane, semestr.id);
  return plik(zip, `karty_powierzen_${semestr.oznaczenie.replace("/", "-")}.zip`, "application/zip");
}
