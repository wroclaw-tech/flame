"use client";

import type { ComponentProps, ReactElement, ReactNode } from "react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { Wynik } from "@/lib/typy";
import { useAkcja } from "./akcje";

export function Potwierdz<T>({
  przycisk,
  tytul,
  opis,
  potwierdz,
  akcja,
  poSukcesie,
  wariant = "default",
}: {
  przycisk: ReactElement;
  tytul: string;
  opis: ReactNode;
  potwierdz: string;
  akcja: () => Promise<Wynik<T>>;
  poSukcesie?: () => void;
  wariant?: ComponentProps<typeof Button>["variant"];
}) {
  const [otwarte, setOtwarte] = useState(false);
  const [trwa, wykonaj] = useAkcja();
  return (
    <AlertDialog open={otwarte} onOpenChange={setOtwarte}>
      <AlertDialogTrigger render={przycisk} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{tytul}</AlertDialogTitle>
          <AlertDialogDescription>{opis}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Anuluj</AlertDialogCancel>
          <Button
            variant={wariant}
            disabled={trwa}
            onClick={() =>
              wykonaj(akcja, () => {
                setOtwarte(false);
                poSukcesie?.();
              })
            }
          >
            {trwa ? <Spinner data-icon="inline-start" /> : null}
            {potwierdz}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
