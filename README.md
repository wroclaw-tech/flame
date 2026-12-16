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

Seed (`src/seed/`) opisuje rok akademicki 2026/27 na Wydziale Informatyki i Telekomunikacji (W4N) oraz jeden plan Wydziału Zarządzania (W8N).

Konta: `adam.lewandowski` (osoba dokonująca powierzeń, W4N), `barbara.wozniak` (osoba dokonująca powierzeń, W8N), `joanna.krawczyk` (dział kształcenia), `admin`.

| PU | Sytuacja | Dane |
| --- | --- | --- |
| UC06 | zapis bez ostrzeżeń o limicie | Ewa Zając, INZ004101 P, 30 h |
| UC06 | ostrzeżenia K4 i K5 | Piotr Nowak, INZ004103 L, 30 h |
| UC06 | blokada K3 | Katarzyna Wójcik, INZ004103 L, 30 h (limit 264 h) |
| UC06 | podwyższony limit za zgodą prorektora | Paweł Kaczmarek, INZ004103 L, 30 h (limit 180 h) |
| UC09 | braki w obsadzie i pensum, propozycje w różnych stanach | semestr 2026/27-L |
| UC09 | brak planów (K2) | semestr 2025/26-L |
| UC12 | otwarta propozycja | token `00000000-0000-4000-8000-000000000001` |
| UC12 | otwarta propozycja wymagająca zgody (K2) | token `00000000-0000-4000-8000-000000000002` |
| UC12 | istnieje nowsza wersja (K1) | token `00000000-0000-4000-8000-000000000003` |
| UC12 | upłynął termin (K1) | token `00000000-0000-4000-8000-000000000004` |
| UC17 | zatwierdzony plan ze zmianą po zatwierdzeniu i dwa plany w przygotowaniu | semestr 2026/27-L |

Termin odpowiedzi otwartych propozycji to 14 dni od uruchomienia seeda – po tym czasie wystarczy ponowić `bun run db:seed`.

Limit za zgodą prorektora (300%) jest wartością przykładową: RB6 nie podaje górnej granicy.

## Struktura

- `src/db/schema/` — tabele, typy wyliczeniowe, widoki i relacje
- `src/db/client.ts` — klient bazy danych
- `src/seed/` — skrypt wczytujący dane przykładowe (`data/` — dane w podziale na obszary)
- `drizzle/` — wygenerowane migracje SQL
