import { FlameIcon } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { pobierzPropozycjePoTokenie } from "@/server/publiczna";
import { Odpowiedz } from "./odpowiedz";

export const metadata: Metadata = { title: "Propozycja powierzenia zajęć", referrer: "no-referrer" };

async function Tresc({ params }: { params: PageProps<"/propozycja/[token]">["params"] }) {
  const { token } = await params;
  const dane = await pobierzPropozycjePoTokenie(token);
  if (!dane) notFound();
  return <Odpowiedz token={token} dane={dane} />;
}

export default function Page({ params }: PageProps<"/propozycja/[token]">) {
  return (
    <main className="min-h-svh bg-muted/40 px-4 py-6 md:py-10">
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground"><FlameIcon className="size-4" /></span>FLAME
        </p>
        <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-xl" />}>
          <Tresc params={params} />
        </Suspense>
      </div>
    </main>
  );
}
