import type { Rola } from "./typy";

export type Konto = { login: string; role: Rola[]; aktywne?: boolean; prowadzacy?: string; wydzial?: string };

export const konta: Konto[] = [
  { login: "admin", role: ["administrator"] },
  { login: "joanna.krawczyk", role: ["pracownikDzialuKsztalcenia"] },
  {
    login: "adam.lewandowski",
    role: ["osobaDokonujacaPowierzen", "prowadzacy"],
    prowadzacy: "adam.lewandowski@pwr.edu.pl",
    wydzial: "W4N",
  },
  { login: "anna.kowalska", role: ["prowadzacy"], prowadzacy: "anna.kowalska@pwr.edu.pl" },
  { login: "piotr.nowak", role: ["prowadzacy"], prowadzacy: "piotr.nowak@pwr.edu.pl" },
  { login: "ewa.zajac", role: ["prowadzacy"], prowadzacy: "ewa.zajac@pwr.edu.pl" },
  { login: "marek.dabrowski", role: ["prowadzacy"], prowadzacy: "marek.dabrowski@pwr.edu.pl" },
  { login: "barbara.wozniak", role: ["osobaDokonujacaPowierzen"], wydzial: "W8N" },
  { login: "jan.mazur", role: ["osobaDokonujacaPowierzen"], aktywne: false, wydzial: "W4N" },
];
