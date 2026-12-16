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

`db:seed` wymaga lokalnej kopii arkusza obsady (zob. [Dane z arkusza obsady](#dane-z-arkusza-obsady)). Bez arkusza można użyć danych fikcyjnych: `bun run db:seed:demo`.

Baza nasłuchuje na `localhost:5438` (użytkownik, hasło i baza: `flame`).

## Skrypty

| Skrypt | Opis |
| --- | --- |
| `db:up` / `db:down` | uruchomienie / zatrzymanie kontenera PostgreSQL |
| `db:generate` | wygenerowanie migracji ze schematu |
| `db:migrate` | zastosowanie migracji |
| `db:seed` | wyczyszczenie tabel i wczytanie danych z arkusza obsady |
| `db:seed:demo` | wyczyszczenie tabel i wczytanie danych fikcyjnych |
| `db:reset` / `db:reset:demo` | usunięcie wolumenu bazy, ponowne utworzenie, migracje i dane z arkusza / fikcyjne |
| `db:studio` | Drizzle Studio |
| `typecheck` | sprawdzenie typów |

## Dane z arkusza obsady

Umieść plik `OBSADA_2023_24_lato_23_11.xlsm` w katalogu `dane/` (inną ścieżkę można podać w zmiennej `OBSADA_XLSM`) i uruchom `bun run db:seed`. Arkusz zawiera dane osobowe, a repozytorium jest publiczne, dlatego w Git znajduje się tylko kod odczytujący plik – **nie dodawaj arkusza ani eksportu bazy do repozytorium**.

Z arkusza pochodzą prowadzący, kursy, liczba studentów i grup oraz obsada. Obsada z roku 2023/24 jest wczytywana jako rok 2026/27. Program studiów IST I stopnia (kody, godziny, ECTS) pochodzi z [sylabusa cyklu 2025/26](https://sylabus.usos.pwr.edu.pl/public/api/education-program-document/show/25-ist-1-s-1) i jest stosowany do wszystkich roczników tego kierunku.

Wartości, których nie ma w źródłach:

- kody kursów pozostałych kierunków są umowne (np. `INS-I-S3-02`), a ich ECTS wynosi 0,
- adresy e-mail (`@flame.test`) i numery pracowników są sztuczne,
- wymiar etatu i zniżki są oszacowane na podstawie pensum z arkusza,
- doktoranci i osoby spoza wydziału są zapisani jako eksperci zewnętrzni,
- propozycje, odpowiedzi, preferencje i zatwierdzenia planów są wygenerowane na potrzeby testów,
- kursy z arkusza, których nie ma w aktualnym sylabusie, są pomijane (seed wypisuje ich listę).

Konta: `prodziekan.w4n`, `prodziekan.w8n` (osoby dokonujące powierzeń), `dzial.ksztalcenia`, `admin`.

Po wczytaniu seed wypisuje przykładowe dane do sprawdzenia UC06, UC12 i UC17. Tokeny propozycji są takie same jak w danych fikcyjnych. UC09: semestr 2026/27-L, a brak planów (K2) – 2025/26-L.

## Dane fikcyjne

`bun run db:seed:demo` opisuje rok akademicki 2026/27 na Wydziale Informatyki i Telekomunikacji (W4N) oraz jeden plan Wydziału Zarządzania (W8N).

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

Termin odpowiedzi otwartych propozycji to 14 dni od uruchomienia seeda – po tym czasie wystarczy ponownie uruchomić seed.

Limit za zgodą prorektora (300%) jest wartością przykładową: RB6 nie podaje górnej granicy.

## Struktura

- `src/db/schema/` — tabele, typy wyliczeniowe, widoki i relacje
- `src/db/client.ts` — klient bazy danych
- `src/seed/` — skrypt wczytujący dane (`data/` — dane fikcyjne, `obsada/` — odczyt arkusza i program z sylabusa, `wstaw/` — zapis do bazy)
- `dane/` — lokalny arkusz obsady, ignorowany przez Git
- `drizzle/` — wygenerowane migracje SQL
