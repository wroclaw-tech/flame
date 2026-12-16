"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { ROLE } from "@/lib/format";
import type { Rola } from "@/lib/typy";

export function LogowanieTestowe({ konta }: { konta: { login: string; role: Rola[]; wydzial: string | null }[] }) {
  const [login, setLogin] = useState<string | null>(null);

  const zaloguj = async (wybrany: string) => {
    setLogin(wybrany);
    const odpowiedz = await fetch("/api/auth/logowanie-testowe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ login: wybrany }),
    }).catch(() => null);
    if (odpowiedz?.ok) window.location.assign("/pulpit");
    else {
      setLogin(null);
      toast.error("Nie udało się zalogować.");
    }
  };

  return (
    <>
      <Separator />
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground">Konta testowe, tylko w środowisku lokalnym</p>
        {konta.map((k) => (
          <Button key={k.login} variant="outline" className="h-auto justify-start py-2" disabled={login !== null} onClick={() => zaloguj(k.login)}>
            {login === k.login ? <Spinner data-icon="inline-start" /> : null}
            <span className="flex min-w-0 flex-col items-start">
              <span>{k.login}</span>
              <span className="text-xs font-normal text-muted-foreground">
                {k.role.map((r) => ROLE[r]).join(", ")}
                {k.wydzial ? ` · ${k.wydzial}` : ""}
              </span>
            </span>
          </Button>
        ))}
      </div>
    </>
  );
}
