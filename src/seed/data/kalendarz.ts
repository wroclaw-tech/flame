import type { RodzajSemestru } from "./typy";

export type RokAkademicki = {
  oznaczenie: string;
  dataRozpoczecia: string;
  semestry: { rodzaj: RodzajSemestru; terminPrzekazaniaPowierzen: string }[];
};

export const rok = (poczatek: number): RokAkademicki => ({
  oznaczenie: `${poczatek}/${String(poczatek + 1).slice(2)}`,
  dataRozpoczecia: `${poczatek}-10-01`,
  semestry: [
    { rodzaj: "zimowy", terminPrzekazaniaPowierzen: `${poczatek}-10-22` },
    { rodzaj: "letni", terminPrzekazaniaPowierzen: `${poczatek + 1}-03-20` },
  ],
});

export const lataAkademickie: RokAkademicki[] = [rok(2024), rok(2025), rok(2026)];
