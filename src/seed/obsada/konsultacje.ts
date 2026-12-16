import { zaDni } from "../data/daty";
import { grupyPracownicze, normyPensum } from "../data/normy";
import { kluczPlanu, type PlanPowierzen, type Powierzenie, type Zapotrzebowanie } from "../data/powierzenia";
import type { Kurs } from "../data/program";
import { tokeny, type Pozycja, type Propozycja, type Wersja } from "../data/propozycje";
import type { NauczycielAkademicki } from "../data/prowadzacy";
import { godzinyZapotrzebowania } from "./plany";

const LICZBA_ZATWIERDZONYCH_LETNICH = 2;

type Zajecia = { plan: PlanPowierzen; zapotrzebowanie: Zapotrzebowanie; powierzenie: Powierzenie };
type Obciazenie = { wymagaZgody: boolean; ponadLimit: boolean };

const WYSYLKA = {
  "2026/27-Z": { dataWyslania: "2026-10-01T09:00:00+02:00", terminOdpowiedzi: "2026-10-08", odpowiedz: "2026-10-05" },
  "2026/27-L": { dataWyslania: "2026-12-01T09:00:00+01:00", terminOdpowiedzi: "2026-12-08", odpowiedz: "2026-12-04" },
};
type Semestr = keyof typeof WYSYLKA;

const zajeciaPlanow = (plany: PlanPowierzen[]): Zajecia[] =>
  plany.flatMap((plan) =>
    plan.zapotrzebowania.flatMap((zapotrzebowanie) =>
      zapotrzebowanie.powierzenia.map((powierzenie) => ({ plan, zapotrzebowanie, powierzenie })),
    ),
  );

const pogrupuj = (zajecia: Zajecia[]) => {
  const wynik = new Map<string, Zajecia[]>();
  for (const z of zajecia) {
    wynik.set(z.powierzenie.prowadzacy, [...(wynik.get(z.powierzenie.prowadzacy) ?? []), z]);
  }
  return wynik;
};

function policzObciazenia(zajecia: Zajecia[], nauczyciele: NauczycielAkademicki[]) {
  const wynik = new Map<string, Obciazenie>();
  const wgOsoby = pogrupuj(zajecia);
  for (const n of nauczyciele) {
    const { grupaPracownicza, stanowisko, wymiarEtatu, inneGodziny = [] } = n.rozliczenia[0]!;
    const norma = normyPensum.find((x) => x.grupaPracownicza === grupaPracownicza && x.stanowisko === stanowisko)!;
    const { progZgodyPisemnej } = grupyPracownicze.find((g) => g.nazwa === grupaPracownicza)!;
    const bazowe = Math.round(norma.pensumBazowe * Number(wymiarEtatu));
    const inne = inneGodziny.reduce((s, g) => s + g.liczbaGodzin, 0);
    const godziny = (wgOsoby.get(n.adresEmail) ?? []).reduce((s, z) => s + z.powierzenie.liczbaGodzin, inne);
    wynik.set(n.adresEmail, {
      wymagaZgody: godziny * 100 > bazowe * progZgodyPisemnej,
      ponadLimit: godziny * 100 > bazowe * norma.limitMaksymalny,
    });
  }
  return wynik;
}

function zatwierdzPlany(plany: PlanPowierzen[], kursy: Map<string, Kurs>, obciazenia: Map<string, Obciazenie>) {
  let letnie = 0;
  for (const plan of plany) {
    const kompletny = plan.zapotrzebowania.every(
      (z) => z.powierzenia.reduce((s, p) => s + p.liczbaGodzin, 0) === godzinyZapotrzebowania(z, kursy),
    );
    const ponadLimit = zajeciaPlanow([plan]).some((z) => obciazenia.get(z.powierzenie.prowadzacy)?.ponadLimit);
    const zimowy = plan.semestr === "2026/27-Z";
    if (kompletny && !ponadLimit && (zimowy || letnie < LICZBA_ZATWIERDZONYCH_LETNICH)) {
      plan.dataZatwierdzenia = zimowy ? "2026-10-20" : "2026-12-09";
      plan.dataPrzekazania = zimowy ? "2026-10-21" : "2026-12-10";
      if (!zimowy) letnie++;
    } else if (zimowy) {
      plan.przyczynaOpoznienia = kompletny
        ? "Obciążenie prowadzącego przekracza maksymalny limit godzin."
        : "Plan zawiera nieobsadzone godziny.";
    }
  }
}

function dorobGrupe(letnie: Zajecia[], kursy: Map<string, Kurs>, obciazenia: Map<string, Obciazenie>) {
  const wgOsoby = pogrupuj(letnie);
  const zmiana = letnie.find(({ plan, zapotrzebowanie: z, powierzenie: p }) => {
    const grupa = kursy.get(z.kurs)!.formy[z.forma]!;
    const obciazenie = obciazenia.get(p.prowadzacy);
    return (
      plan.dataZatwierdzenia &&
      (z.rzeczywistaLiczbaGrup ?? 0) > 1 &&
      p.liczbaGodzin > grupa &&
      obciazenie &&
      !obciazenie.wymagaZgody &&
      wgOsoby.get(p.prowadzacy)!.length > 1
    );
  });
  if (!zmiana) throw new Error("Brak powierzenia, na którym można pokazać dorobienie grupy.");
  zmiana.powierzenie.dataModyfikacji = "2026-12-14T10:30:00+01:00";
  zmiana.zapotrzebowanie.zgloszenia = [
    {
      dataZgloszenia: "2026-12-11T09:15:00+01:00",
      liczbaGrup: 1,
      uzasadnienie: "[dane testowe] Na kurs zapisało się więcej studentów, niż mieści się w istniejących grupach.",
      status: "zrealizowane",
    },
  ];
  return { ...zmiana, grupa: kursy.get(zmiana.zapotrzebowanie.kurs)!.formy[zmiana.zapotrzebowanie.forma]! };
}

const pozycje = (zajecia: Zajecia[]): Pozycja[] =>
  zajecia.map(({ plan, zapotrzebowanie, powierzenie }) => ({
    plan: kluczPlanu(plan.instancja, plan.semestr),
    kurs: zapotrzebowanie.kurs,
    forma: zapotrzebowanie.forma,
    liczbaGodzin: powierzenie.liczbaGodzin,
  }));

export function zbudujKonsultacje(
  plany: PlanPowierzen[],
  listaKursow: Kurs[],
  nauczyciele: NauczycielAkademicki[],
): Propozycja[] {
  const kursy = new Map(listaKursow.map((k) => [k.kod, k]));
  const wszystkie = zajeciaPlanow(plany);
  const obciazenia = policzObciazenia(wszystkie, nauczyciele);
  zatwierdzPlany(plany, kursy, obciazenia);

  const letnie = wszystkie.filter((z) => z.plan.semestr === "2026/27-L");
  const zimowe = wszystkie.filter((z) => z.plan.semestr === "2026/27-Z");
  const dorobiona = dorobGrupe(letnie, kursy, obciazenia);
  const wolneTokeny = { ...tokeny } as Partial<typeof tokeny>;
  const wezToken = (nazwa: keyof typeof tokeny) => {
    const token = wolneTokeny[nazwa];
    delete wolneTokeny[nazwa];
    return token;
  };

  const otwartaWysylka = { dataWyslania: `${zaDni(-1)}T09:00:00+01:00`, terminOdpowiedzi: zaDni(14) };
  const wersja = (numer: number, semestr: Semestr, zajecia: Zajecia[]) => ({
    numer,
    dataWyslania: WYSYLKA[semestr].dataWyslania,
    terminOdpowiedzi: WYSYLKA[semestr].terminOdpowiedzi,
    pozycje: pozycje(zajecia),
  });
  const zaakceptowana = (semestr: Semestr, zajecia: Zajecia[], wymagaZgody: boolean): Wersja => ({
    ...wersja(1, semestr, zajecia),
    status: "zaakceptowana",
    dataAkceptacji: WYSYLKA[semestr].odpowiedz,
    odpowiedzi: [
      {
        dataOtrzymania: `${WYSYLKA[semestr].odpowiedz}T12:00:00+01:00`,
        kanal: "formularz",
        rodzaj: "zgoda",
        zgodaNaPrzekroczenie: wymagaZgody,
      },
    ],
  });
  const milczaca = (semestr: Semestr, zajecia: Zajecia[], token?: string): Wersja => ({
    ...wersja(1, semestr, zajecia),
    status: "zaakceptowanaMilczaco",
    token,
  });
  const zUwagami = (zajecia: Zajecia[], rozwiazana: boolean): Wersja => {
    const { kurs, forma } = zajecia[0]!.zapotrzebowanie;
    return {
      ...wersja(1, "2026/27-L", zajecia),
      status: rozwiazana ? "rozwiazana" : "zgloszonoUwagi",
      odpowiedzi: [
        {
          dataOtrzymania: "2026-12-07T08:12:00+01:00",
          kanal: "email",
          rodzaj: rozwiazana ? "prosbaOZmiane" : undefined,
          tresc: "[dane testowe] Proszę o zmianę liczby godzin w pierwszej pozycji propozycji.",
          uwagi: [{ kurs, forma, zadanie: "zmianaLiczbyGodzin" }],
          analizaAi: {
            rozpoznanyRodzaj: "prosbaOZmiane",
            pewnosc: rozwiazana ? "0.91" : "0.62",
            wymagaWeryfikacji: !rozwiazana,
            zweryfikowana: rozwiazana,
            pozycje: [{ kurs, forma }],
          },
          rozwiazanie: rozwiazana
            ? {
                dataRozwiazania: "2026-12-10T13:00:00+01:00",
                sposob: "odrzucenie",
                uzasadnienie: "[dane testowe] Brak innego prowadzącego, który może przejąć te zajęcia.",
                nowaWersja: 2,
              }
            : undefined,
        },
      ],
    };
  };
  const otwarta = (numer: number, zajecia: Zajecia[], token?: string, dodatkowaInformacja?: string): Wersja => ({
    ...wersja(numer, "2026/27-L", zajecia),
    ...otwartaWysylka,
    status: "wyslana",
    token,
    dodatkowaInformacja,
  });

  const propozycje: Propozycja[] = [];
  [...pogrupuj(zimowe)].forEach(([prowadzacy, zajecia], i) => {
    const wymagaZgody = obciazenia.get(prowadzacy)?.wymagaZgody ?? false;
    const wersje = [
      i % 6 === 5 && !wymagaZgody
        ? milczaca("2026/27-Z", zajecia)
        : zaakceptowana("2026/27-Z", zajecia, wymagaZgody),
    ];
    propozycje.push({ prowadzacy, semestr: "2026/27-Z", wersje });
  });

  let kolejny = 0;
  for (const [prowadzacy, zajecia] of pogrupuj(letnie)) {
    const wymagaZgody = obciazenia.get(prowadzacy)?.wymagaZgody ?? false;
    let wersje: Wersja[];
    if (prowadzacy === dorobiona.powierzenie.prowadzacy) {
      const przedZmiana = zaakceptowana("2026/27-L", zajecia, false);
      const pozycja = przedZmiana.pozycje[zajecia.findIndex((z) => z.powierzenie === dorobiona.powierzenie)]!;
      pozycja.liczbaGodzin -= dorobiona.grupa;
      wersje = [
        przedZmiana,
        otwarta(2, zajecia, wezToken("otwarta"), "Dodano grupę utworzoną po zatwierdzeniu planu."),
      ];
    } else if (zajecia.some((z) => z.plan.dataZatwierdzenia)) {
      wersje = [zaakceptowana("2026/27-L", zajecia, wymagaZgody)];
    } else if (wymagaZgody && wolneTokeny.otwartaZeZgoda) {
      wersje = [
        { ...zUwagami(zajecia, true), token: wezToken("zastapiona") },
        otwarta(2, zajecia, wezToken("otwartaZeZgoda"), "Prośba o zmianę liczby godzin nie została uwzględniona."),
      ];
    } else {
      const wariant = kolejny++ % 5;
      if (wariant === 0) wersje = [otwarta(1, zajecia)];
      else if (wariant === 1 && !wymagaZgody) wersje = [milczaca("2026/27-L", zajecia, wezToken("poTerminie"))];
      else if (wariant === 2) wersje = [zUwagami(zajecia, false)];
      else wersje = [zaakceptowana("2026/27-L", zajecia, wymagaZgody)];
    }
    propozycje.push({ prowadzacy, semestr: "2026/27-L", wersje });
  }
  return propozycje;
}
