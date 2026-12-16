import type { Dane } from "../dane";
import { rok } from "../data/kalendarz";
import { tokeny } from "../data/propozycje";
import type { Preferencja } from "../data/prowadzacy";
import { wydzialy } from "../data/wydzialy";
import { wczytajArkusz } from "./arkusz";
import { zbudujKonsultacje } from "./konsultacje";
import { zbudujOsoby } from "./osoby";
import { kierunki, ROK, WYDZIAL, zbudujPlany } from "./plany";

export const PLIK_OBSADY = process.env.OBSADA_XLSM || "dane/OBSADA_2023_24_lato_23_11.xlsm";

export async function wczytajObsade(): Promise<Dane> {
  const plik = Bun.file(PLIK_OBSADY);
  if (!(await plik.exists())) {
    throw new Error(
      `Brak arkusza obsady: ${PLIK_OBSADY}. Umieść go w katalogu dane/ ` +
        "albo wczytaj dane fikcyjne poleceniem: bun run db:seed:demo",
    );
  }

  const arkusz = wczytajArkusz(await plik.arrayBuffer());
  const uzyte = new Set(arkusz.kursy.flatMap((k) => k.formy.flatMap((f) => [...f.godziny.keys()])));
  const rokObsady = rok(ROK);
  const { nauczyciele, eksperci, adresy, nazwiska } = zbudujOsoby(
    arkusz.osoby,
    rokObsady.oznaczenie,
    WYDZIAL,
    uzyte,
  );
  const { grupyKursow, pominiete, ...plany } = zbudujPlany(arkusz.kursy, adresy, nazwiska);
  const propozycje = zbudujKonsultacje(plany.planyPowierzen, plany.kursy, nauczyciele);

  const prowadzone = new Map<string, Set<string>>();
  for (const z of plany.planyPowierzen.flatMap((p) => p.zapotrzebowania)) {
    for (const p of z.powierzenia) {
      prowadzone.set(p.prowadzacy, (prowadzone.get(p.prowadzacy) ?? new Set()).add(z.kurs));
    }
  }
  for (const osoba of [...nauczyciele, ...eksperci]) {
    const kursy = prowadzone.get(osoba.adresEmail) ?? new Set();
    osoba.kompetencje = grupyKursow.filter((g) => [...g].some((kod) => kursy.has(kod))).flatMap((g) => [...g]);
  }

  const preferencje = plany.planyPowierzen
    .filter((p) => p.semestr === "2026/27-L" && !p.dataZatwierdzenia)
    .flatMap((p) => p.zapotrzebowania)
    .flatMap((z) => z.powierzenia.slice(0, 1).map((p) => ({ z, p })))
    .filter((_, i) => i % 6 === 0)
    .map(
      ({ z, p }): Preferencja => ({
        prowadzacy: p.prowadzacy,
        semestr: "2026/27-L",
        kurs: z.kurs,
        preferowanaForma: z.forma,
        dataZgloszenia: "2026-11-16T10:00:00+01:00",
      }),
    );

  if (pominiete.length) console.log(`Pominięto kursy spoza aktualnego sylabusa: ${pominiete.join(", ")}.`);

  return {
    ...plany,
    wydzialy,
    kierunki,
    lataAkademickie: [ROK - 3, ROK - 2, ROK - 1, ROK].map(rok),
    nauczyciele,
    eksperci,
    preferencje,
    propozycje,
    konta: [
      {
        login: "prowadzacy",
        role: ["prowadzacy"],
        prowadzacy: propozycje.find((p) => p.wersje.some((w) => w.token === tokeny.otwarta))!.prowadzacy,
      },
      { login: "admin", role: ["administrator"] },
      { login: "dzial.ksztalcenia", role: ["pracownikDzialuKsztalcenia"] },
      { login: "prodziekan.w4n", role: ["osobaDokonujacaPowierzen"], wydzial: "W4N" },
      { login: "prodziekan.w8n", role: ["osobaDokonujacaPowierzen"], wydzial: "W8N" },
    ],
  };
}
