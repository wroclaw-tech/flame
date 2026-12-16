"use client";

import { SearchIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pasuje } from "@/lib/format";

export type Opcja = { value: number; label: string; opis?: string; dodatek?: ReactNode };

export function WyborZListy({
  id,
  opcje,
  wartosc,
  onZmiana,
  placeholder,
  wyczysc = true,
  className,
  niepoprawne,
  disabled,
}: {
  id?: string;
  opcje: Opcja[];
  wartosc: number | null;
  onZmiana: (id: number | null) => void;
  placeholder: string;
  wyczysc?: boolean;
  className?: string;
  niepoprawne?: boolean;
  disabled?: boolean;
}) {
  return (
    <Combobox
      items={opcje}
      value={opcje.find((o) => o.value === wartosc) ?? null}
      onValueChange={(o: Opcja | null) => onZmiana(o?.value ?? null)}
      isItemEqualToValue={(a: Opcja, b: Opcja) => a.value === b.value}
      filter={(o: Opcja, szukane: string) => pasuje(szukane, o.label, o.opis)}
      limit={80}
      disabled={disabled}
    >
      <ComboboxInput
        id={id}
        placeholder={placeholder}
        showClear={wyczysc && wartosc !== null}
        className={className}
        aria-invalid={niepoprawne}
        disabled={disabled}
      />
      <ComboboxContent>
        <ComboboxEmpty>Brak wyników</ComboboxEmpty>
        <ComboboxList>
          {(o: Opcja) => (
            <ComboboxItem key={o.value} value={o}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{o.label}</span>
                {o.opis ? <span className="truncate text-xs text-muted-foreground">{o.opis}</span> : null}
              </span>
              {o.dodatek}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export function Wybor<T extends string>({
  id,
  opcje,
  wartosc,
  onZmiana,
  className,
  etykieta,
}: {
  id?: string;
  opcje: Record<T, string> | { value: T; label: string }[];
  wartosc: T;
  onZmiana: (w: T) => void;
  className?: string;
  etykieta?: string;
}) {
  const lista = Array.isArray(opcje) ? opcje : (Object.entries(opcje) as [T, string][]).map(([value, label]) => ({ value, label }));
  return (
    <Select items={lista} value={wartosc} onValueChange={(w) => w !== null && onZmiana(w as T)}>
      <SelectTrigger id={id} className={className} aria-label={etykieta}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {lista.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function Szukaj({ wartosc, onZmiana, placeholder }: { wartosc: string; onZmiana: (w: string) => void; placeholder: string }) {
  return (
    <InputGroup className="w-full sm:w-64">
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput type="search" value={wartosc} onChange={(e) => onZmiana(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </InputGroup>
  );
}
