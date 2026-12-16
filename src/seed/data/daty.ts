const DZIEN_MS = 24 * 60 * 60 * 1000;

export const zaDni = (dni: number) =>
  new Date(Date.now() + dni * DZIEN_MS).toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
