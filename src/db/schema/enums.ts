import { pgEnum } from "drizzle-orm/pg-core";

export const rodzajZajec = pgEnum("rodzaj_zajec", ["W", "C", "L", "P", "S"]);
export const rodzajSemestru = pgEnum("rodzaj_semestru", ["zimowy", "letni"]);
export const stopienStudiow = pgEnum("stopien_studiow", ["I", "II"]);
export const formaStudiow = pgEnum("forma_studiow", ["stacjonarne", "niestacjonarne"]);
export const stanowisko = pgEnum("stanowisko", [
  "profesor",
  "profesorUczelni",
  "adiunkt",
  "asystent",
  "starszyWykladowca",
  "wykladowca",
  "lektor",
  "instruktor",
]);
export const podstawaZnizki = pgEnum("podstawa_znizki", [
  "pelnionaFunkcja",
  "osiagnieciaNaukowe",
  "wazneZadaniaUczelni",
  "inna",
]);
export const statusZgloszenia = pgEnum("status_zgloszenia", ["oczekujace", "zrealizowane", "odrzucone"]);
export const rola = pgEnum("rola", [
  "osobaDokonujacaPowierzen",
  "prowadzacy",
  "pracownikDzialuKsztalcenia",
  "administrator",
]);
export const statusPropozycji = pgEnum("status_propozycji", [
  "wyslana",
  "zaakceptowana",
  "zaakceptowanaMilczaco",
  "zgloszonoUwagi",
  "rozwiazana",
]);
export const rodzajOdpowiedzi = pgEnum("rodzaj_odpowiedzi", ["zgoda", "odmowa", "prosbaOZmiane"]);
export const kanalOdpowiedzi = pgEnum("kanal_odpowiedzi", ["formularz", "email"]);
export const zadanieZmiany = pgEnum("zadanie_zmiany", ["rezygnacja", "zmianaLiczbyGodzin", "innaZmiana"]);
export const sposobRozwiazania = pgEnum("sposob_rozwiazania", ["zmianaPowierzen", "odrzucenie"]);
export const rodzajInnychGodzin = pgEnum("rodzaj_innych_godzin", ["pracaDyplomowa", "opiekaNadDoktorantami", "inne"]);
export const rodzajWiadomosci = pgEnum("rodzaj_wiadomosci", [
  "propozycja",
  "przypomnienie",
  "potwierdzenieOdpowiedzi",
  "rozwiazanieUwagi",
  "zatwierdzeniePlanu",
  "dorobienieGrupy",
  "kartaPowierzen",
]);
export const statusWiadomosci = pgEnum("status_wiadomosci", ["oczekuje", "wyslana", "blad"]);
