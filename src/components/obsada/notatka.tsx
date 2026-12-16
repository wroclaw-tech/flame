"use client";

import { StickyNoteIcon } from "lucide-react";
import { useState } from "react";
import { useAkcja } from "@/components/app/akcje";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { zapiszNotatke } from "@/server/akcje/obsada";

export function Notatka({ zapotrzebowanieId, tresc, kurs }: { zapotrzebowanieId: number; tresc: string | null; kurs: string }) {
  const [otwarte, setOtwarte] = useState(false);
  const [tekst, setTekst] = useState(tresc ?? "");
  const [trwa, wykonaj] = useAkcja();
  return (
    <Popover open={otwarte} onOpenChange={(o) => { setOtwarte(o); if (o) setTekst(tresc ?? ""); }}>
      <PopoverTrigger render={<Button variant="ghost" size="icon-sm" aria-label={tresc ? `Notatka: ${kurs}` : `Dodaj notatkę: ${kurs}`} />}>
        <StickyNoteIcon className={cn(tresc ? "text-warning" : "text-muted-foreground/60")} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader><PopoverTitle>Notatka do pozycji</PopoverTitle></PopoverHeader>
        <Textarea value={tekst} onChange={(e) => setTekst(e.target.value)} rows={4} aria-label="Treść notatki" />
        <Button size="sm" className="self-end" disabled={trwa} onClick={() => wykonaj(() => zapiszNotatke({ zapotrzebowanieId, notatka: tekst }), () => setOtwarte(false))}>
          Zapisz notatkę
        </Button>
      </PopoverContent>
    </Popover>
  );
}
