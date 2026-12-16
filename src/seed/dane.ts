import type { RokAkademicki } from "./data/kalendarz";
import type { Konto } from "./data/konta";
import type { InstancjaPlanu, PlanPowierzen } from "./data/powierzenia";
import type { Kierunek, Kurs, PlanStudiow } from "./data/program";
import type { Propozycja } from "./data/propozycje";
import type { EkspertZewnetrzny, NauczycielAkademicki, Preferencja } from "./data/prowadzacy";
import type { Wydzial } from "./data/wydzialy";

export type Dane = {
  wydzialy: Wydzial[];
  kierunki: Kierunek[];
  kursy: Kurs[];
  planyStudiow: PlanStudiow[];
  lataAkademickie: RokAkademicki[];
  nauczyciele: NauczycielAkademicki[];
  eksperci: EkspertZewnetrzny[];
  preferencje: Preferencja[];
  instancjePlanu: InstancjaPlanu[];
  planyPowierzen: PlanPowierzen[];
  propozycje: Propozycja[];
  konta: Konto[];
};
