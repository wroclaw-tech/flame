import { relations } from "drizzle-orm";
import { wydzial } from "./wydzial";
import { etap, etapKurs, formaZajec, kierunek, kurs, planStudiow } from "./program";
import {
  instancjaPlanu,
  planPowierzen,
  powierzenieZajec,
  rokAkademicki,
  semestr,
  zapotrzebowanie,
  zgloszenieDorobieniaGrupy,
} from "./organizacja";
import {
  ekspertZewnetrzny,
  grupaPracownicza,
  inneGodziny,
  kompetencja,
  kontoUzytkownika,
  nauczycielAkademicki,
  normaPensum,
  preferencjaProwadzacego,
  prowadzacy,
  roczneRozliczeniePensum,
  znizkaPensum,
} from "./prowadzacy";
import {
  analizaAi,
  analizaAiPozycja,
  odpowiedzProwadzacego,
  pozycjaPropozycji,
  rozwiazanieUwagi,
  uwagaDoPozycji,
  wersjaPropozycji,
} from "./propozycje";

export const wydzialRelations = relations(wydzial, ({ many }) => ({
  kierunki: many(kierunek),
  prowadzacy: many(prowadzacy),
  konta: many(kontoUzytkownika),
}));

export const kierunekRelations = relations(kierunek, ({ one, many }) => ({
  wydzial: one(wydzial, { fields: [kierunek.wydzialId], references: [wydzial.id] }),
  planyStudiow: many(planStudiow),
}));

export const planStudiowRelations = relations(planStudiow, ({ one, many }) => ({
  kierunek: one(kierunek, { fields: [planStudiow.kierunekId], references: [kierunek.id] }),
  etapy: many(etap),
  instancje: many(instancjaPlanu),
}));

export const etapRelations = relations(etap, ({ one, many }) => ({
  planStudiow: one(planStudiow, { fields: [etap.planStudiowId], references: [planStudiow.id] }),
  kursy: many(etapKurs),
}));

export const kursRelations = relations(kurs, ({ many }) => ({
  etapy: many(etapKurs),
  formyZajec: many(formaZajec),
  kompetencje: many(kompetencja),
  preferencje: many(preferencjaProwadzacego),
}));

export const etapKursRelations = relations(etapKurs, ({ one }) => ({
  etap: one(etap, { fields: [etapKurs.etapId], references: [etap.id] }),
  kurs: one(kurs, { fields: [etapKurs.kursId], references: [kurs.id] }),
}));

export const formaZajecRelations = relations(formaZajec, ({ one, many }) => ({
  kurs: one(kurs, { fields: [formaZajec.kursId], references: [kurs.id] }),
  zapotrzebowania: many(zapotrzebowanie),
}));

export const rokAkademickiRelations = relations(rokAkademicki, ({ many }) => ({
  semestry: many(semestr),
  rozliczenia: many(roczneRozliczeniePensum),
}));

export const semestrRelations = relations(semestr, ({ one, many }) => ({
  rokAkademicki: one(rokAkademicki, { fields: [semestr.rokAkademickiId], references: [rokAkademicki.id] }),
  rozpoczeteInstancje: many(instancjaPlanu),
  planyPowierzen: many(planPowierzen),
  preferencje: many(preferencjaProwadzacego),
  wersjePropozycji: many(wersjaPropozycji),
}));

export const instancjaPlanuRelations = relations(instancjaPlanu, ({ one, many }) => ({
  planStudiow: one(planStudiow, { fields: [instancjaPlanu.planStudiowId], references: [planStudiow.id] }),
  semestrRozpoczecia: one(semestr, { fields: [instancjaPlanu.semestrRozpoczeciaId], references: [semestr.id] }),
  planyPowierzen: many(planPowierzen),
}));

export const planPowierzenRelations = relations(planPowierzen, ({ one, many }) => ({
  instancjaPlanu: one(instancjaPlanu, { fields: [planPowierzen.instancjaPlanuId], references: [instancjaPlanu.id] }),
  semestr: one(semestr, { fields: [planPowierzen.semestrId], references: [semestr.id] }),
  zapotrzebowania: many(zapotrzebowanie),
}));

export const zapotrzebowanieRelations = relations(zapotrzebowanie, ({ one, many }) => ({
  planPowierzen: one(planPowierzen, { fields: [zapotrzebowanie.planPowierzenId], references: [planPowierzen.id] }),
  formaZajec: one(formaZajec, { fields: [zapotrzebowanie.formaZajecId], references: [formaZajec.id] }),
  powierzenia: many(powierzenieZajec),
  zgloszeniaDorobienia: many(zgloszenieDorobieniaGrupy),
}));

export const powierzenieZajecRelations = relations(powierzenieZajec, ({ one, many }) => ({
  zapotrzebowanie: one(zapotrzebowanie, {
    fields: [powierzenieZajec.zapotrzebowanieId],
    references: [zapotrzebowanie.id],
  }),
  prowadzacy: one(prowadzacy, { fields: [powierzenieZajec.prowadzacyId], references: [prowadzacy.id] }),
  pozycjePropozycji: many(pozycjaPropozycji),
}));

export const zgloszenieDorobieniaGrupyRelations = relations(zgloszenieDorobieniaGrupy, ({ one }) => ({
  zapotrzebowanie: one(zapotrzebowanie, {
    fields: [zgloszenieDorobieniaGrupy.zapotrzebowanieId],
    references: [zapotrzebowanie.id],
  }),
}));

export const prowadzacyRelations = relations(prowadzacy, ({ one, many }) => ({
  wydzial: one(wydzial, { fields: [prowadzacy.wydzialId], references: [wydzial.id] }),
  nauczycielAkademicki: one(nauczycielAkademicki),
  ekspertZewnetrzny: one(ekspertZewnetrzny),
  konto: one(kontoUzytkownika),
  powierzenia: many(powierzenieZajec),
  preferencje: many(preferencjaProwadzacego),
  kompetencje: many(kompetencja),
  wersjePropozycji: many(wersjaPropozycji),
}));

export const nauczycielAkademickiRelations = relations(nauczycielAkademicki, ({ one, many }) => ({
  prowadzacy: one(prowadzacy, { fields: [nauczycielAkademicki.prowadzacyId], references: [prowadzacy.id] }),
  rozliczenia: many(roczneRozliczeniePensum),
}));

export const ekspertZewnetrznyRelations = relations(ekspertZewnetrzny, ({ one }) => ({
  prowadzacy: one(prowadzacy, { fields: [ekspertZewnetrzny.prowadzacyId], references: [prowadzacy.id] }),
}));

export const grupaPracowniczaRelations = relations(grupaPracownicza, ({ many }) => ({
  normy: many(normaPensum),
}));

export const normaPensumRelations = relations(normaPensum, ({ one, many }) => ({
  grupaPracownicza: one(grupaPracownicza, {
    fields: [normaPensum.grupaPracowniczaId],
    references: [grupaPracownicza.id],
  }),
  rozliczenia: many(roczneRozliczeniePensum),
}));

export const roczneRozliczeniePensumRelations = relations(roczneRozliczeniePensum, ({ one, many }) => ({
  nauczycielAkademicki: one(nauczycielAkademicki, {
    fields: [roczneRozliczeniePensum.nauczycielAkademickiId],
    references: [nauczycielAkademicki.prowadzacyId],
  }),
  rokAkademicki: one(rokAkademicki, {
    fields: [roczneRozliczeniePensum.rokAkademickiId],
    references: [rokAkademicki.id],
  }),
  normaPensum: one(normaPensum, {
    fields: [roczneRozliczeniePensum.normaPensumId],
    references: [normaPensum.id],
  }),
  znizki: many(znizkaPensum),
  inneGodziny: many(inneGodziny),
}));

export const inneGodzinyRelations = relations(inneGodziny, ({ one }) => ({
  roczneRozliczeniePensum: one(roczneRozliczeniePensum, {
    fields: [inneGodziny.roczneRozliczeniePensumId],
    references: [roczneRozliczeniePensum.id],
  }),
}));

export const znizkaPensumRelations = relations(znizkaPensum, ({ one }) => ({
  roczneRozliczeniePensum: one(roczneRozliczeniePensum, {
    fields: [znizkaPensum.roczneRozliczeniePensumId],
    references: [roczneRozliczeniePensum.id],
  }),
}));

export const preferencjaProwadzacegoRelations = relations(preferencjaProwadzacego, ({ one }) => ({
  prowadzacy: one(prowadzacy, { fields: [preferencjaProwadzacego.prowadzacyId], references: [prowadzacy.id] }),
  semestr: one(semestr, { fields: [preferencjaProwadzacego.semestrId], references: [semestr.id] }),
  kurs: one(kurs, { fields: [preferencjaProwadzacego.kursId], references: [kurs.id] }),
}));

export const kompetencjaRelations = relations(kompetencja, ({ one }) => ({
  prowadzacy: one(prowadzacy, { fields: [kompetencja.prowadzacyId], references: [prowadzacy.id] }),
  kurs: one(kurs, { fields: [kompetencja.kursId], references: [kurs.id] }),
}));

export const kontoUzytkownikaRelations = relations(kontoUzytkownika, ({ one }) => ({
  prowadzacy: one(prowadzacy, { fields: [kontoUzytkownika.prowadzacyId], references: [prowadzacy.id] }),
  wydzial: one(wydzial, { fields: [kontoUzytkownika.wydzialId], references: [wydzial.id] }),
}));

export const wersjaPropozycjiRelations = relations(wersjaPropozycji, ({ one, many }) => ({
  prowadzacy: one(prowadzacy, { fields: [wersjaPropozycji.prowadzacyId], references: [prowadzacy.id] }),
  semestr: one(semestr, { fields: [wersjaPropozycji.semestrId], references: [semestr.id] }),
  pozycje: many(pozycjaPropozycji),
  odpowiedzi: many(odpowiedzProwadzacego),
  rozwiazanie: one(rozwiazanieUwagi),
}));

export const pozycjaPropozycjiRelations = relations(pozycjaPropozycji, ({ one, many }) => ({
  wersjaPropozycji: one(wersjaPropozycji, {
    fields: [pozycjaPropozycji.wersjaPropozycjiId],
    references: [wersjaPropozycji.id],
  }),
  powierzenieZajec: one(powierzenieZajec, {
    fields: [pozycjaPropozycji.powierzenieZajecId],
    references: [powierzenieZajec.id],
  }),
  uwagi: many(uwagaDoPozycji),
  analizy: many(analizaAiPozycja),
}));

export const odpowiedzProwadzacegoRelations = relations(odpowiedzProwadzacego, ({ one, many }) => ({
  wersjaPropozycji: one(wersjaPropozycji, {
    fields: [odpowiedzProwadzacego.wersjaPropozycjiId],
    references: [wersjaPropozycji.id],
  }),
  uwagi: many(uwagaDoPozycji),
  analizaAi: one(analizaAi),
  rozwiazanie: one(rozwiazanieUwagi),
}));

export const uwagaDoPozycjiRelations = relations(uwagaDoPozycji, ({ one }) => ({
  odpowiedzProwadzacego: one(odpowiedzProwadzacego, {
    fields: [uwagaDoPozycji.odpowiedzProwadzacegoId],
    references: [odpowiedzProwadzacego.id],
  }),
  pozycjaPropozycji: one(pozycjaPropozycji, {
    fields: [uwagaDoPozycji.pozycjaPropozycjiId],
    references: [pozycjaPropozycji.id],
  }),
}));

export const analizaAiRelations = relations(analizaAi, ({ one, many }) => ({
  odpowiedzProwadzacego: one(odpowiedzProwadzacego, {
    fields: [analizaAi.odpowiedzProwadzacegoId],
    references: [odpowiedzProwadzacego.id],
  }),
  wskazanePozycje: many(analizaAiPozycja),
}));

export const analizaAiPozycjaRelations = relations(analizaAiPozycja, ({ one }) => ({
  analizaAi: one(analizaAi, { fields: [analizaAiPozycja.analizaAiId], references: [analizaAi.id] }),
  pozycjaPropozycji: one(pozycjaPropozycji, {
    fields: [analizaAiPozycja.pozycjaPropozycjiId],
    references: [pozycjaPropozycji.id],
  }),
}));

export const rozwiazanieUwagiRelations = relations(rozwiazanieUwagi, ({ one }) => ({
  odpowiedzProwadzacego: one(odpowiedzProwadzacego, {
    fields: [rozwiazanieUwagi.odpowiedzProwadzacegoId],
    references: [odpowiedzProwadzacego.id],
  }),
  wersjaPropozycji: one(wersjaPropozycji, {
    fields: [rozwiazanieUwagi.wersjaPropozycjiId],
    references: [wersjaPropozycji.id],
  }),
}));
