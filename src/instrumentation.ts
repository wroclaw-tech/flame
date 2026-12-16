export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { wykonajZadaniaTerminowe } = await import("./server/terminy");
  const uruchom = () => wykonajZadaniaTerminowe().catch((blad) => console.error("Zadania terminowe:", blad));
  setTimeout(uruchom, 15_000);
  setInterval(uruchom, 60 * 60 * 1000);
}
