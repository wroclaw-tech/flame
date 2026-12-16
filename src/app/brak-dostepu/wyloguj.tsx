"use client";

import { Button } from "@/components/ui/button";

export function Wyloguj() {
  return (
    <Button
      variant="outline"
      onClick={async () => {
        await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
        window.location.href = "/logowanie";
      }}
    >
      Wyloguj
    </Button>
  );
}
