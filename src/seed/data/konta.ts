import type { Rola } from "./typy";

export type Konto = { login: string; role: Rola[]; aktywne?: boolean; prowadzacy?: string; wydzial?: string };

export const konta: Konto[] = [
  { login: "admin", role: ["administrator"] },
  { login: "joanna.krawczyk", role: ["pracownikDzialuKsztalcenia"] },
  {
    login: "adam.lewandowski",
    role: ["osobaDokonujacaPowierzen", "prowadzacy"],
    prowadzacy: "adam.lewandowski@flame.test",
    wydzial: "W4N",
  },
  { login: "anna.kowalska", role: ["prowadzacy"], prowadzacy: "anna.kowalska@flame.test" },
  { login: "piotr.nowak", role: ["prowadzacy"], prowadzacy: "piotr.nowak@flame.test" },
  { login: "ewa.zajac", role: ["prowadzacy"], prowadzacy: "ewa.zajac@flame.test" },
  { login: "marek.dabrowski", role: ["prowadzacy"], prowadzacy: "marek.dabrowski@flame.test" },
  { login: "barbara.wozniak", role: ["osobaDokonujacaPowierzen"], wydzial: "W8N" },
  { login: "jan.mazur", role: ["osobaDokonujacaPowierzen"], aktywne: false, wydzial: "W4N" },
];
