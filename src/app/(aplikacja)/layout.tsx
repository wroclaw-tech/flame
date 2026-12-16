import { Suspense } from "react";
import { PasekBoczny } from "@/components/app/pasek-boczny";
import { PasekOffline } from "@/components/app/offline";
import { Sidebar, SidebarContent, SidebarGroup, SidebarInset, SidebarMenu, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { nazwaPlanu, osoba } from "@/lib/format";
import { pobierzLiczniki } from "@/server/liczniki";
import { pobierzObsade } from "@/server/obsada";
import { wybranySemestr, wymagajKonta } from "@/server/sesja";

async function Nawigacja() {
  const konto = await wymagajKonta();
  const { wybrany, semestry } = await wybranySemestr();
  const odp = konto.role.includes("osobaDokonujacaPowierzen") && konto.wydzialId;
  const [liczniki, obsada] = await Promise.all([
    pobierzLiczniki(wybrany.id, odp ? konto.wydzialId : null),
    odp ? pobierzObsade(konto.wydzialId!, wybrany.rokId) : null,
  ]);
  return (
    <PasekBoczny
      konto={konto}
      semestry={semestry}
      semestrId={wybrany.id}
      liczniki={liczniki}
      cele={{
        osoby: (obsada?.osoby ?? [])
          .filter((o) => o.wydzialId === konto.wydzialId)
          .map((o) => ({ nazwa: osoba(o), opis: o.katedra ?? undefined, href: `/prowadzacy/${o.id}` })),
        plany: (obsada?.plany ?? [])
          .filter((p) => p.semestrId === wybrany.id)
          .map((p) => ({ nazwa: nazwaPlanu(p), opis: p.kierunek, href: `/plany/${p.id}` })),
      }}
    />
  );
}

function SzkieletNawigacji() {
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {["70%", "55%", "80%", "60%", "75%", "50%"].map((szerokosc) => (
              <li key={szerokosc}>
                <Skeleton className="mx-2 my-2 h-4" style={{ width: szerokosc }} />
              </li>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <SidebarProvider>
      <Suspense fallback={<SzkieletNawigacji />}>
        <Nawigacja />
      </Suspense>
      <SidebarInset className="min-w-0">
        <PasekOffline />
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
