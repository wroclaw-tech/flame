import type { NextRequest } from "next/server";
import { utils } from "xlsx";
import { data, dzisiaj } from "@/lib/format";
import { blad, plik, XLSX, zUprawnieniem } from "@/server/pliki";
import { doPliku } from "@/server/karty";
import { pobierzSemestry } from "@/server/kalendarz";
import { pobierzPlanySemestru, wczytajPowierzenia, widocznePlany } from "@/server/zatwierdzone";

export async function GET(zadanie: NextRequest) {
  const konto = await zUprawnieniem(["pracownikDzialuKsztalcenia", "osobaDokonujacaPowierzen"]);
  if (konto instanceof Response) return konto;
  const q = zadanie.nextUrl.searchParams;
  const { semestry } = await pobierzSemestry();
  const semestr = semestry.find((s) => s.id === Number(q.get("semestr")));
  if (!semestr) return blad("Wybierz semestr.");
  const plany = new Set((q.get("plany") ?? "").split(",").filter(Boolean).map(Number));
  if (!plany.size) return blad("Wskaż co najmniej jeden plan powierzeń");
  const dozwolone = new Set(widocznePlany(await pobierzPlanySemestru(semestr.id), konto).map((p) => p.id));
  if ([...plany].some((id) => !dozwolone.has(id))) return blad("Brak uprawnień.", 403);
  const od = q.get("od");
  if (od && (!/^\d{4}-\d{2}-\d{2}$/.test(od) || od > dzisiaj())) return blad("Data nie może być późniejsza niż dzisiejsza");

  const wiersze = (await wczytajPowierzenia(semestr.id)).filter((w) => plany.has(w.planId) && (!od || w.zmieniono >= od));
  if (!wiersze.length) return blad(od ? `Brak zmian w powierzeniach od ${data(od)}` : "Wybrane plany nie są zatwierdzone.");

  const tabela = wiersze.map((w) => ({
    Kierunek: w.kierunek,
    "Stopień studiów": w.stopien,
    "Forma studiów": w.formaStudiow,
    "Instancja planu": w.instancja,
    Semestr: w.semestr,
    Etap: w.etap,
    "Kod kursu": w.kod,
    "Nazwa kursu": w.kurs,
    "Forma zajęć": w.forma,
    "Liczba godzin": w.godziny,
    Tytuł: w.tytul ?? "",
    Imię: w.imie,
    Nazwisko: w.nazwisko,
    "E-mail": w.email,
    "Po zatwierdzeniu": w.poZatwierdzeniu ? "tak" : "nie",
  }));
  const oznaczenie = semestr.oznaczenie.replace(/^(\d{4})\/\d{2}-(.)$/, "$1$2");
  const nazwa = `powierzenia_${oznaczenie}_${dzisiaj()}`;
  const arkusz = utils.json_to_sheet(tabela);
  if (q.get("format") === "csv") {
    const bezFormul = utils.json_to_sheet(
      tabela.map((w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, /^[=+\-@\t]/.test(String(v)) ? `'${v}` : v]))),
    );
    return plik("﻿" + utils.sheet_to_csv(bezFormul, { FS: ";" }), `${nazwa}.csv`, "text/csv; charset=utf-8");
  }
  arkusz["!cols"] = [24, 10, 14, 20, 12, 6, 22, 44, 10, 10, 14, 16, 20, 34, 12].map((wch) => ({ wch }));
  arkusz["!autofilter"] = { ref: arkusz["!ref"]! };
  return plik(new Uint8Array(doPliku({ Powierzenia: arkusz })), `${nazwa}.xlsx`, XLSX);
}
