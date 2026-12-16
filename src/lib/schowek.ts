export const doTsv = (wiersze: (string | number)[][]) => wiersze.map((w) => w.join("\t")).join("\n");

export const zTsv = (tekst: string) =>
  tekst
    .replace(/\r\n?/g, "\n")
    .replace(/\n$/, "")
    .split("\n")
    .map((w) => w.split("\t").map((k) => k.trim()));

export function liczbaZKomorki(tekst: string): number | null {
  const czysty = tekst.replace(/\s|h$/gi, "").replace(",", ".");
  if (!czysty || czysty === "-" || czysty === "–") return 0;
  const n = Number(czysty);
  return Number.isInteger(n) && n >= 0 && n <= 5000 ? n : null;
}
