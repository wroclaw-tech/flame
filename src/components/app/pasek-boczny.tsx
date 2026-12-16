"use client";

import { ChevronsUpDownIcon, FlameIcon, LogOutIcon, MonitorIcon, MoonIcon, SearchIcon, SunIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { pasuje, ROLE } from "@/lib/format";
import type { Konto, Semestr } from "@/lib/typy";
import { wybierzSemestr } from "@/server/akcje/konta";
import { menuDlaRol } from "./menu";
import { Wybor } from "./wybor";

type Cel = { nazwa: string; opis?: string; href: string };

export function PasekBoczny({
  konto,
  semestry,
  semestrId,
  liczniki,
  cele,
}: {
  konto: Konto;
  semestry: Semestr[];
  semestrId: number;
  liczniki: { uwagi: number; zgloszenia: number };
  cele: { osoby: Cel[]; plany: Cel[] };
}) {
  const sciezka = usePathname();
  const { setOpenMobile } = useSidebar();
  const { theme, setTheme } = useTheme();
  const [paleta, setPaleta] = useState(false);
  const [zmienia, startZmiany] = useTransition();
  const menu = menuDlaRol(konto.role);

  useEffect(() => {
    const klawisz = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaleta((x) => !x);
      }
    };
    window.addEventListener("keydown", klawisz);
    return () => window.removeEventListener("keydown", klawisz);
  }, []);

  const wyloguj = async () => {
    const odpowiedz = await fetch("/api/auth/sign-out", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }).catch(() => null);
    if (odpowiedz?.ok) window.location.assign("/logowanie");
    else toast.error("Nie udało się wylogować. Sprawdź połączenie.");
  };

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/pulpit" />}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <FlameIcon className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="font-semibold">FLAME</span>
                <span className="truncate text-xs text-muted-foreground">{konto.wydzialNazwa ?? "Przydział zajęć"}</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton variant="outline" tooltip="Szukaj" onClick={() => setPaleta(true)}>
              <SearchIcon />
              <span className="flex-1 text-muted-foreground">Szukaj</span>
              <Kbd className="group-data-[collapsible=icon]:hidden">⌘K</Kbd>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="group-data-[collapsible=icon]:hidden" aria-busy={zmienia}>
          <Wybor
            etykieta="Semestr"
            className="w-full"
            opcje={semestry.toReversed().map((s) => ({ value: String(s.id), label: `Semestr ${s.oznaczenie}` }))}
            wartosc={String(semestrId)}
            onZmiana={(id) => startZmiany(() => wybierzSemestr(Number(id)))}
          />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {menu.map((grupa) => (
          <SidebarGroup key={grupa.nazwa}>
            <SidebarGroupLabel>{grupa.nazwa}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {grupa.pozycje.map(({ nazwa, href, Ikona, licznik }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={sciezka === href || sciezka.startsWith(`${href}/`)}
                      tooltip={nazwa}
                      render={<Link href={href} onClick={() => setOpenMobile(false)} />}
                    >
                      <Ikona />
                      <span>{nazwa}</span>
                    </SidebarMenuButton>
                    {licznik && liczniki[licznik] ? <SidebarMenuBadge>{liczniki[licznik]}</SidebarMenuBadge> : null}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
                <Avatar className="size-8">
                  {konto.zdjecie ? <AvatarImage src={konto.zdjecie} alt="" /> : null}
                  <AvatarFallback>{konto.nazwa.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate font-medium">{konto.nazwa}</span>
                  <span className="truncate text-xs text-muted-foreground">{konto.role.map((r) => ROLE[r]).join(", ")}</span>
                </span>
                <ChevronsUpDownIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="min-w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="truncate">{konto.email}</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
                  <DropdownMenuRadioItem value="light"><SunIcon />Jasny</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dark"><MoonIcon />Ciemny</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="system"><MonitorIcon />Jak w systemie</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={wyloguj}><LogOutIcon />Wyloguj</DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />

      <CommandDialog open={paleta} onOpenChange={setPaleta} title="Szukaj" description="Przejdź do widoku, osoby albo planu">
        <Command filter={(wartosc, szukane) => (pasuje(szukane, wartosc) ? 1 : 0)}>
          <CommandInput placeholder="Widok, osoba albo plan…" />
          <CommandList>
            <CommandEmpty>Brak wyników</CommandEmpty>
            <CelePalety nazwa="Widoki" cele={menu.flatMap((g) => g.pozycje)} zamknij={() => setPaleta(false)} />
            <CelePalety nazwa="Plany powierzeń" cele={cele.plany} zamknij={() => setPaleta(false)} />
            <CelePalety nazwa="Prowadzący" cele={cele.osoby} zamknij={() => setPaleta(false)} />
          </CommandList>
        </Command>
      </CommandDialog>
    </Sidebar>
  );
}

function CelePalety({ nazwa, cele, zamknij }: { nazwa: string; cele: Cel[]; zamknij: () => void }) {
  if (!cele.length) return null;
  return (
    <CommandGroup heading={nazwa}>
      {cele.map((c) => (
        <CommandItem key={c.href} value={`${c.nazwa} ${c.opis ?? ""} ${c.href}`} onSelect={() => document.getElementById(`cel${c.href}`)?.click()}>
          <Link id={`cel${c.href}`} href={c.href} prefetch={false} onClick={zamknij} tabIndex={-1} className="flex min-w-0 flex-1 items-center justify-between gap-3">
            <span className="truncate">{c.nazwa}</span>
            {c.opis ? <span className="truncate text-xs text-muted-foreground">{c.opis}</span> : null}
          </Link>
        </CommandItem>
      ))}
    </CommandGroup>
  );
}
