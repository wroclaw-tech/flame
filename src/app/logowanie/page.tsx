import { FlameIcon } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { logowanieTestoweWlaczone, usosSkonfigurowany } from "@/lib/auth";
import { kontaTestowe } from "@/server/konta";
import { odczytajSesje } from "@/server/sesja";
import { LogowanieTestowe } from "./logowanie-testowe";

export const metadata: Metadata = { title: "Logowanie" };

async function Zalogowany() {
  const { stan } = await odczytajSesje();
  if (stan === "ok") redirect("/pulpit");
  if (stan === "brakKonta") redirect("/brak-dostepu");
  return null;
}

async function Usos() {
  await connection();
  return usosSkonfigurowany ? (
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a href="/api/auth/usos/login" className={buttonVariants({ size: "lg" })}>
      Zaloguj się przez USOS
    </a>
  ) : (
    <Alert>
      <AlertTitle>Logowanie USOS nie jest skonfigurowane</AlertTitle>
      <AlertDescription>Uzupełnij USOS_CONSUMER_KEY i USOS_CONSUMER_SECRET w pliku .env.</AlertDescription>
    </Alert>
  );
}

async function Testowe() {
  await connection();
  return logowanieTestoweWlaczone ? <LogowanieTestowe konta={await kontaTestowe()} /> : null;
}

export default function Page() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <span className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <FlameIcon className="size-5" />
          </span>
          <CardTitle>
            <h1>FLAME</h1>
          </CardTitle>
          <CardDescription>Przydział zajęć dydaktycznych na wydziale</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Suspense fallback={<Skeleton className="h-9 w-full" />}>
            <Usos />
          </Suspense>
          <Suspense>
            <Zalogowany />
            <Testowe />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
