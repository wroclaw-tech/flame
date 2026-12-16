import { godzinyPozycji, obsadzone, policzGodziny } from "./pensum";
import type { Obsada, Pozycja } from "./typy";

export type Przydzial = { zapotrzebowanieId: number; prowadzacyId: number; godziny: number; bylo: number };
export type Szkic = { przydzialy: Przydzial[]; pozostalo: { pozycja: Pozycja; godziny: number }[] };

export function zaproponujPrzydzial(obsada: Obsada, plany: Set<number>): Szkic {
  const godziny = policzGodziny(obsada.osoby, obsada.pozycje, obsada.plany, obsada.semestry);
  const razem = new Map([...godziny].map(([id, g]) => [id, g.razem]));
  const osoby = new Map(obsada.osoby.map((o) => [o.id, o]));
  const preferencje = Map.groupBy(obsada.preferencje, (p) => p.prowadzacyId);

  const otwarte = obsada.pozycje
    .filter((p) => plany.has(p.planId) && godzinyPozycji(p) > obsadzone(p))
    .sort((a, b) => (obsada.kompetencje[a.kursId]?.length ?? 0) - (obsada.kompetencje[b.kursId]?.length ?? 0) || a.id - b.id);

  const przydzialy: Przydzial[] = [];
  const pozostalo: Szkic["pozostalo"] = [];

  for (const pozycja of otwarte) {
    let wolne = godzinyPozycji(pozycja) - obsadzone(pozycja);
    const nowe = new Map<number, number>();
    const juzProwadzi = new Map(pozycja.powierzenia.map((p) => [p.prowadzacyId, p.godziny]));

    while (wolne > 0) {
      const porcja = Math.min(pozycja.godzinyGrupy, wolne % pozycja.godzinyGrupy || pozycja.godzinyGrupy);
      let najlepszy: { id: number; ocena: number } | null = null;
      for (const id of obsada.kompetencje[pozycja.kursId] ?? []) {
        const rozliczenie = osoby.get(id)?.rozliczenie;
        if (!rozliczenie || !rozliczenie.pensum) continue;
        const po = razem.get(id)! + porcja;
        if (po > rozliczenie.pensum) continue;
        const chce = preferencje.get(id) ?? [];
        const preferuje = chce.some((c) => c.kursId === pozycja.kursId && (!c.forma || c.forma === pozycja.forma))
          ? 100
          : chce.some((c) => c.kursId === pozycja.kursId)
            ? 60
            : chce.some((c) => !c.kursId && c.forma === pozycja.forma)
              ? 15
              : 0;
        const brak = (rozliczenie.pensum - razem.get(id)!) / rozliczenie.pensum;
        const ocena = preferuje + 50 * brak + (juzProwadzi.has(id) || nowe.has(id) ? 20 : 0);
        if (!najlepszy || ocena > najlepszy.ocena) najlepszy = { id, ocena };
      }
      if (!najlepszy) break;
      nowe.set(najlepszy.id, (nowe.get(najlepszy.id) ?? 0) + porcja);
      razem.set(najlepszy.id, razem.get(najlepszy.id)! + porcja);
      wolne -= porcja;
    }
    for (const [prowadzacyId, dodane] of nowe) {
      const bylo = juzProwadzi.get(prowadzacyId) ?? 0;
      przydzialy.push({ zapotrzebowanieId: pozycja.id, prowadzacyId, godziny: bylo + dodane, bylo });
    }
    if (wolne) pozostalo.push({ pozycja, godziny: wolne });
  }
  return { przydzialy, pozostalo };
}
