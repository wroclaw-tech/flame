import {
  BookOpenIcon,
  BriefcaseIcon,
  CheckCheckIcon,
  ClipboardListIcon,
  FileInputIcon,
  GaugeIcon,
  HeartHandshakeIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  MailIcon,
  MessageSquareWarningIcon,
  SendIcon,
  ShieldIcon,
  TableIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { Rola } from "@/lib/typy";

export type Pozycja = { nazwa: string; href: string; Ikona: LucideIcon; role?: Rola[]; licznik?: "uwagi" | "zgloszenia" };
const ODP: Rola[] = ["osobaDokonujacaPowierzen"];
const DK: Rola[] = ["pracownikDzialuKsztalcenia"];

export const MENU: { nazwa: string; pozycje: Pozycja[] }[] = [
  {
    nazwa: "Powierzenia",
    pozycje: [
      { nazwa: "Pulpit", href: "/pulpit", Ikona: LayoutDashboardIcon },
      { nazwa: "Stan powierzeń", href: "/stan", Ikona: GaugeIcon, role: ODP },
      { nazwa: "Plany powierzeń", href: "/plany", Ikona: ClipboardListIcon, role: ODP },
      { nazwa: "Arkusz obsady", href: "/arkusz", Ikona: TableIcon, role: ODP },
      { nazwa: "Propozycje przydziałów", href: "/propozycje", Ikona: SendIcon, role: ODP },
      { nazwa: "Uwagi do rozwiązania", href: "/uwagi", Ikona: MessageSquareWarningIcon, role: ODP, licznik: "uwagi" },
      { nazwa: "Zatwierdzone powierzenia", href: "/zatwierdzone", Ikona: CheckCheckIcon, role: [...DK, ...ODP] },
      { nazwa: "Zgłoszenia grup", href: "/zgloszenia", Ikona: ListChecksIcon, role: [...DK, ...ODP], licznik: "zgloszenia" },
    ],
  },
  {
    nazwa: "Moje zajęcia",
    pozycje: [
      { nazwa: "Moje powierzenia", href: "/moje", Ikona: BriefcaseIcon, role: ["prowadzacy"] },
      { nazwa: "Moje preferencje", href: "/preferencje", Ikona: HeartHandshakeIcon, role: ["prowadzacy"] },
    ],
  },
  {
    nazwa: "Dane",
    pozycje: [
      { nazwa: "Prowadzący", href: "/prowadzacy", Ikona: UsersIcon, role: ODP },
      { nazwa: "Program studiów", href: "/program", Ikona: BookOpenIcon, role: ODP },
      { nazwa: "Import / eksport", href: "/import", Ikona: FileInputIcon, role: ODP },
    ],
  },
  {
    nazwa: "System",
    pozycje: [
      { nazwa: "Wiadomości", href: "/wiadomosci", Ikona: MailIcon, role: ODP },
      { nazwa: "Historia zmian", href: "/historia", Ikona: HistoryIcon, role: [...ODP, "administrator"] },
      { nazwa: "Konta użytkowników", href: "/konta", Ikona: ShieldIcon, role: ["administrator"] },
    ],
  },
];

export const IKONA_OSOBY = UserIcon;

export const menuDlaRol = (role: Rola[]) =>
  MENU.map((g) => ({ ...g, pozycje: g.pozycje.filter((p) => !p.role || p.role.some((r) => role.includes(r))) })).filter((g) => g.pozycje.length);
