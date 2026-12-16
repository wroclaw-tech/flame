import { utils } from "xlsx";
import { KOLUMNY, PRZYKLADY } from "@/server/import";
import { doPliku } from "@/server/karty";
import { plik, XLSX, zUprawnieniem } from "@/server/pliki";

export async function GET() {
  const konto = await zUprawnieniem(["osobaDokonujacaPowierzen"]);
  if (konto instanceof Response) return konto;
  const arkusz = (nazwa: keyof typeof KOLUMNY) => {
    const a = utils.aoa_to_sheet([[...KOLUMNY[nazwa]], PRZYKLADY[nazwa]]);
    a["!cols"] = KOLUMNY[nazwa].map((k) => ({ wch: Math.max(k.length + 2, 8) }));
    return a;
  };
  return plik(
    new Uint8Array(doPliku({ Program: arkusz("Program"), Prowadzący: arkusz("Prowadzący") })),
    "szablon_importu.xlsx",
    XLSX,
  );
}
