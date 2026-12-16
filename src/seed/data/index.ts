import type { Dane } from "../dane";
import { lataAkademickie } from "./kalendarz";
import { konta } from "./konta";
import { instancjePlanu, planyPowierzen } from "./powierzenia";
import { kierunki, kursy, planyStudiow } from "./program";
import { propozycje } from "./propozycje";
import { eksperci, nauczyciele, preferencje } from "./prowadzacy";
import { wydzialy } from "./wydzialy";

export const daneDemo: Dane = {
  wydzialy,
  kierunki,
  kursy,
  planyStudiow,
  lataAkademickie,
  nauczyciele,
  eksperci,
  preferencje,
  instancjePlanu,
  planyPowierzen,
  propozycje,
  konta,
};
