"use client";

import { CloudOffIcon } from "lucide-react";
import { useOffline } from "next/offline";
import { useEffect } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function PasekOffline() {
  if (!useOffline()) return null;
  return (
    <div className="px-4 pt-4 md:px-6">
      <Alert role="status">
        <CloudOffIcon />
        <AlertTitle>Brak połączenia</AlertTitle>
        <AlertDescription>
          Możesz przeglądać otwarte widoki. Zmiany zapiszą się same po powrocie sieci, o ile nie zamkniesz karty.
        </AlertDescription>
      </Alert>
    </div>
  );
}

export function RejestracjaSw() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    }
  }, []);
  return null;
}
