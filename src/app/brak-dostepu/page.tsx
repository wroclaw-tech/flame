import { ShieldXIcon } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { odczytajSesje } from "@/server/sesja";
import { Wyloguj } from "./wyloguj";

export const metadata: Metadata = { title: "Brak dostępu" };

async function Adres() {
  const sesja = await odczytajSesje();
  if (sesja.stan === "ok") redirect("/pulpit");
  if (sesja.stan === "brakSesji") redirect("/logowanie");
  return <strong>{sesja.email}</strong>;
}

export default function Page() {
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ShieldXIcon />
          </EmptyMedia>
          <EmptyTitle>Nie masz jeszcze dostępu</EmptyTitle>
          <EmptyDescription>
            Logowanie się powiodło, ale adres{" "}
            <Suspense fallback="…">
              <Adres />
            </Suspense>{" "}
            nie jest przypisany do żadnego konta w FLAME. Poproś administratora o założenie konta z tym adresem.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Wyloguj />
        </EmptyContent>
      </Empty>
    </main>
  );
}
