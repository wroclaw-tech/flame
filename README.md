# FLAME

Faculty Load Allocation Management Engine — baza danych systemu wspierającego przydział zajęć dydaktycznych prowadzącym na wydziale (plany powierzeń, rozliczenie pensum, propozycje przydziału i konsultacje z prowadzącymi).

Projekt realizuje model informacyjny z etapu II jako schemat PostgreSQL zdefiniowany w Drizzle ORM. Atrybuty wyliczane (np. liczba grup, pensum, status planu) są udostępniane przez widoki `v_*`.

## Wymagania

- [Bun](https://bun.sh) 1.x
- Docker z Docker Compose

## Uruchomienie

```sh
bun install
cp .env.example .env
bun run db:up
bun run db:migrate
```

Baza nasłuchuje na `localhost:5438` (użytkownik, hasło i baza: `flame`).

## Skrypty

| Skrypt | Opis |
| --- | --- |
| `db:up` / `db:down` | uruchomienie / zatrzymanie kontenera PostgreSQL |
| `db:generate` | wygenerowanie migracji ze schematu |
| `db:migrate` | zastosowanie migracji |
| `db:studio` | Drizzle Studio |
| `typecheck` | sprawdzenie typów |

## Struktura

- `src/db/schema/` — tabele, typy wyliczeniowe, widoki i relacje
- `src/db/client.ts` — klient bazy danych
- `drizzle/` — wygenerowane migracje SQL
