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
bun run db:seed
```

Baza nasłuchuje na `localhost:5438` (użytkownik, hasło i baza: `flame`).

## Skrypty

| Skrypt | Opis |
| --- | --- |
| `db:up` / `db:down` | uruchomienie / zatrzymanie kontenera PostgreSQL |
| `db:generate` | wygenerowanie migracji ze schematu |
| `db:migrate` | zastosowanie migracji |
| `db:seed` | wyczyszczenie tabel i wczytanie danych przykładowych |
| `db:reset` | usunięcie wolumenu bazy, ponowne utworzenie, migracje i dane przykładowe |
| `db:studio` | Drizzle Studio |
| `typecheck` | sprawdzenie typów |

## Dane przykładowe

Seed (`src/seed/`) opisuje rok akademicki 2026/27 na Wydziale Informatyki i Telekomunikacji (W4N) i obejmuje:

- normy pensum dla grup pracowniczych i stanowisk (RB4–RB6),
- trzy zatwierdzone plany powierzeń semestru zimowego (UC17), w tym powierzenie dodane po zatwierdzeniu w wyniku zrealizowanego zgłoszenia dorobienia grupy,
- plan powierzeń studiów II stopnia w przygotowaniu z przyczyną opóźnienia i nieobsadzonymi godzinami (UC06, UC09),
- plan semestru letniego w przygotowaniu z częściowo obsadzonymi formami zajęć (UC06, UC09),
- nauczycieli z pełnym pensum, z brakującymi godzinami, ze zniżkami pensum oraz z obciążeniem powyżej 125% pensum wymagającym pisemnej zgody (RB5–RB7),
- eksperta zewnętrznego bez rozliczenia pensum,
- propozycje przydziału we wszystkich statusach, w tym akceptację milczącą (RB8), uwagi do pozycji z analizą AI (UC12) oraz rozwiązanie uwag zmianą powierzeń i odrzuceniem, prowadzące do kolejnej wersji (UC15),
- oczekujące zgłoszenie dorobienia grupy,
- konta użytkowników dla każdej roli.

## Struktura

- `src/db/schema/` — tabele, typy wyliczeniowe, widoki i relacje
- `src/db/client.ts` — klient bazy danych
- `src/seed/` — skrypt wczytujący dane przykładowe (`data/` — dane w podziale na obszary)
- `drizzle/` — wygenerowane migracje SQL
