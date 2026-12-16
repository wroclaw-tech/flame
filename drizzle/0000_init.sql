CREATE TYPE "public"."forma_studiow" AS ENUM('stacjonarne', 'niestacjonarne');--> statement-breakpoint
CREATE TYPE "public"."kanal_odpowiedzi" AS ENUM('formularz', 'email');--> statement-breakpoint
CREATE TYPE "public"."podstawa_znizki" AS ENUM('pelnionaFunkcja', 'osiagnieciaNaukowe', 'wazneZadaniaUczelni', 'inna');--> statement-breakpoint
CREATE TYPE "public"."rodzaj_odpowiedzi" AS ENUM('zgoda', 'odmowa', 'prosbaOZmiane');--> statement-breakpoint
CREATE TYPE "public"."rodzaj_semestru" AS ENUM('zimowy', 'letni');--> statement-breakpoint
CREATE TYPE "public"."rodzaj_zajec" AS ENUM('W', 'C', 'L', 'P', 'S');--> statement-breakpoint
CREATE TYPE "public"."rola" AS ENUM('osobaDokonujacaPowierzen', 'prowadzacy', 'pracownikDzialuKsztalcenia', 'administrator');--> statement-breakpoint
CREATE TYPE "public"."sposob_rozwiazania" AS ENUM('zmianaPowierzen', 'odrzucenie');--> statement-breakpoint
CREATE TYPE "public"."stanowisko" AS ENUM('profesor', 'profesorUczelni', 'adiunkt', 'asystent', 'starszyWykladowca', 'wykladowca', 'lektor', 'instruktor');--> statement-breakpoint
CREATE TYPE "public"."status_propozycji" AS ENUM('wyslana', 'zaakceptowana', 'zaakceptowanaMilczaco', 'zgloszonoUwagi', 'rozwiazana');--> statement-breakpoint
CREATE TYPE "public"."status_zgloszenia" AS ENUM('oczekujace', 'zrealizowane', 'odrzucone');--> statement-breakpoint
CREATE TYPE "public"."stopien_studiow" AS ENUM('I', 'II');--> statement-breakpoint
CREATE TYPE "public"."zadanie_zmiany" AS ENUM('rezygnacja', 'zmianaLiczbyGodzin', 'innaZmiana');--> statement-breakpoint
CREATE TABLE "wydzial" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "wydzial_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nazwa" text NOT NULL,
	"skrot" text NOT NULL,
	CONSTRAINT "wydzial_skrot_unique" UNIQUE("skrot")
);
--> statement-breakpoint
CREATE TABLE "etap" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "etap_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"plan_studiow_id" integer NOT NULL,
	"numer" integer NOT NULL,
	CONSTRAINT "etap_planStudiowId_numer_unique" UNIQUE("plan_studiow_id","numer"),
	CONSTRAINT "etap_numer_check" CHECK ("etap"."numer" between 1 and 8)
);
--> statement-breakpoint
CREATE TABLE "etap_kurs" (
	"etap_id" integer NOT NULL,
	"kurs_id" integer NOT NULL,
	CONSTRAINT "etap_kurs_etap_id_kurs_id_pk" PRIMARY KEY("etap_id","kurs_id")
);
--> statement-breakpoint
CREATE TABLE "forma_zajec" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "forma_zajec_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kurs_id" integer NOT NULL,
	"rodzaj" "rodzaj_zajec" NOT NULL,
	"liczba_godzin" integer NOT NULL,
	CONSTRAINT "forma_zajec_kursId_rodzaj_unique" UNIQUE("kurs_id","rodzaj"),
	CONSTRAINT "forma_zajec_liczba_godzin_check" CHECK ("forma_zajec"."liczba_godzin" > 0)
);
--> statement-breakpoint
CREATE TABLE "kierunek" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "kierunek_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"wydzial_id" integer NOT NULL,
	"nazwa" text NOT NULL,
	"skrot" text NOT NULL,
	CONSTRAINT "kierunek_wydzialId_skrot_unique" UNIQUE("wydzial_id","skrot")
);
--> statement-breakpoint
CREATE TABLE "kurs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "kurs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kod" text NOT NULL,
	"nazwa" text NOT NULL,
	"punkty_ects" integer NOT NULL,
	"ogolny" boolean DEFAULT false NOT NULL,
	CONSTRAINT "kurs_kod_unique" UNIQUE("kod")
);
--> statement-breakpoint
CREATE TABLE "plan_studiow" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "plan_studiow_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kierunek_id" integer NOT NULL,
	"stopien" "stopien_studiow" NOT NULL,
	"forma_studiow" "forma_studiow" NOT NULL,
	"obowiazuje_od" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "instancja_planu" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "instancja_planu_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"plan_studiow_id" integer NOT NULL,
	"semestr_rozpoczecia_id" integer NOT NULL,
	"oznaczenie" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_powierzen" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "plan_powierzen_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"instancja_planu_id" integer NOT NULL,
	"semestr_id" integer NOT NULL,
	"data_zatwierdzenia" date,
	"data_przekazania" date,
	"przyczyna_opoznienia" text,
	CONSTRAINT "plan_powierzen_instancjaPlanuId_semestrId_unique" UNIQUE("instancja_planu_id","semestr_id")
);
--> statement-breakpoint
CREATE TABLE "powierzenie_zajec" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "powierzenie_zajec_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"zapotrzebowanie_id" integer NOT NULL,
	"prowadzacy_id" integer NOT NULL,
	"liczba_godzin" integer NOT NULL,
	"data_modyfikacji" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "powierzenie_zajec_liczba_godzin_check" CHECK ("powierzenie_zajec"."liczba_godzin" > 0)
);
--> statement-breakpoint
CREATE TABLE "rok_akademicki" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rok_akademicki_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"oznaczenie" text NOT NULL,
	"data_rozpoczecia" date NOT NULL,
	CONSTRAINT "rok_akademicki_oznaczenie_unique" UNIQUE("oznaczenie")
);
--> statement-breakpoint
CREATE TABLE "semestr" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "semestr_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"rok_akademicki_id" integer NOT NULL,
	"rodzaj" "rodzaj_semestru" NOT NULL,
	"termin_przekazania_powierzen" date NOT NULL,
	CONSTRAINT "semestr_rokAkademickiId_rodzaj_unique" UNIQUE("rok_akademicki_id","rodzaj")
);
--> statement-breakpoint
CREATE TABLE "zapotrzebowanie" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "zapotrzebowanie_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"plan_powierzen_id" integer NOT NULL,
	"forma_zajec_id" integer NOT NULL,
	"liczba_studentow" integer NOT NULL,
	"rzeczywista_liczba_grup" integer,
	CONSTRAINT "zapotrzebowanie_planPowierzenId_formaZajecId_unique" UNIQUE("plan_powierzen_id","forma_zajec_id"),
	CONSTRAINT "zapotrzebowanie_liczba_studentow_check" CHECK ("zapotrzebowanie"."liczba_studentow" >= 0),
	CONSTRAINT "zapotrzebowanie_rzeczywista_liczba_grup_check" CHECK ("zapotrzebowanie"."rzeczywista_liczba_grup" >= 1)
);
--> statement-breakpoint
CREATE TABLE "zgloszenie_dorobienia_grupy" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "zgloszenie_dorobienia_grupy_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"zapotrzebowanie_id" integer NOT NULL,
	"data_zgloszenia" timestamp with time zone DEFAULT now() NOT NULL,
	"liczba_grup" integer NOT NULL,
	"uzasadnienie" text NOT NULL,
	"status" "status_zgloszenia" DEFAULT 'oczekujace' NOT NULL,
	CONSTRAINT "zgloszenie_dorobienia_grupy_liczba_grup_check" CHECK ("zgloszenie_dorobienia_grupy"."liczba_grup" > 0)
);
--> statement-breakpoint
CREATE TABLE "ekspert_zewnetrzny" (
	"prowadzacy_id" integer PRIMARY KEY NOT NULL,
	"numer_umowy" text
);
--> statement-breakpoint
CREATE TABLE "grupa_pracownicza" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "grupa_pracownicza_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nazwa" text NOT NULL,
	"prog_zgody_pisemnej" integer NOT NULL,
	"min_pensum_po_znizkach" numeric(5, 2) NOT NULL,
	CONSTRAINT "grupa_pracownicza_nazwa_unique" UNIQUE("nazwa"),
	CONSTRAINT "grupa_pracownicza_prog_zgody_check" CHECK ("grupa_pracownicza"."prog_zgody_pisemnej" >= 100),
	CONSTRAINT "grupa_pracownicza_min_pensum_check" CHECK ("grupa_pracownicza"."min_pensum_po_znizkach" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "kompetencja" (
	"prowadzacy_id" integer NOT NULL,
	"kurs_id" integer NOT NULL,
	CONSTRAINT "kompetencja_prowadzacy_id_kurs_id_pk" PRIMARY KEY("prowadzacy_id","kurs_id")
);
--> statement-breakpoint
CREATE TABLE "konto_uzytkownika" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "konto_uzytkownika_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"login" text NOT NULL,
	"role" "rola"[] NOT NULL,
	"aktywne" boolean DEFAULT true NOT NULL,
	"prowadzacy_id" integer,
	"wydzial_id" integer,
	CONSTRAINT "konto_uzytkownika_login_unique" UNIQUE("login"),
	CONSTRAINT "konto_uzytkownika_prowadzacyId_unique" UNIQUE("prowadzacy_id"),
	CONSTRAINT "konto_uzytkownika_role_check" CHECK (cardinality("konto_uzytkownika"."role") >= 1)
);
--> statement-breakpoint
CREATE TABLE "nauczyciel_akademicki" (
	"prowadzacy_id" integer PRIMARY KEY NOT NULL,
	"numer_pracownika" text NOT NULL,
	CONSTRAINT "nauczyciel_akademicki_numerPracownika_unique" UNIQUE("numer_pracownika")
);
--> statement-breakpoint
CREATE TABLE "norma_pensum" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "norma_pensum_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"grupa_pracownicza_id" integer NOT NULL,
	"stanowisko" "stanowisko" NOT NULL,
	"pensum_bazowe" integer NOT NULL,
	"limit_maksymalny" integer NOT NULL,
	"limit_ze_zgoda_prorektora" integer,
	CONSTRAINT "norma_pensum_grupaPracowniczaId_stanowisko_unique" UNIQUE("grupa_pracownicza_id","stanowisko"),
	CONSTRAINT "norma_pensum_pensum_bazowe_check" CHECK ("norma_pensum"."pensum_bazowe" > 0),
	CONSTRAINT "norma_pensum_limit_maksymalny_check" CHECK ("norma_pensum"."limit_maksymalny" >= 100),
	CONSTRAINT "norma_pensum_limit_ze_zgoda_check" CHECK ("norma_pensum"."limit_ze_zgoda_prorektora" > "norma_pensum"."limit_maksymalny")
);
--> statement-breakpoint
CREATE TABLE "preferencja_prowadzacego" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "preferencja_prowadzacego_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"prowadzacy_id" integer NOT NULL,
	"semestr_id" integer NOT NULL,
	"kurs_id" integer,
	"preferowana_forma" "rodzaj_zajec",
	"opis_dostepnosci" text,
	"data_zgloszenia" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prowadzacy" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "prowadzacy_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"wydzial_id" integer NOT NULL,
	"tytul" text,
	"imie" text NOT NULL,
	"nazwisko" text NOT NULL,
	"adres_email" text NOT NULL,
	CONSTRAINT "prowadzacy_adresEmail_unique" UNIQUE("adres_email")
);
--> statement-breakpoint
CREATE TABLE "roczne_rozliczenie_pensum" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "roczne_rozliczenie_pensum_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nauczyciel_akademicki_id" integer NOT NULL,
	"rok_akademicki_id" integer NOT NULL,
	"norma_pensum_id" integer NOT NULL,
	"wymiar_etatu" numeric(3, 2) NOT NULL,
	"zgoda_prorektora" boolean DEFAULT false NOT NULL,
	CONSTRAINT "roczne_rozliczenie_pensum_nauczyciel_rok_unique" UNIQUE("nauczyciel_akademicki_id","rok_akademicki_id"),
	CONSTRAINT "roczne_rozliczenie_pensum_wymiar_etatu_check" CHECK ("roczne_rozliczenie_pensum"."wymiar_etatu" > 0 and "roczne_rozliczenie_pensum"."wymiar_etatu" <= 1)
);
--> statement-breakpoint
CREATE TABLE "znizka_pensum" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "znizka_pensum_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"roczne_rozliczenie_pensum_id" integer NOT NULL,
	"podstawa" "podstawa_znizki" NOT NULL,
	"opis" text,
	"liczba_godzin" integer NOT NULL,
	CONSTRAINT "znizka_pensum_liczba_godzin_check" CHECK ("znizka_pensum"."liczba_godzin" > 0)
);
--> statement-breakpoint
CREATE TABLE "analiza_ai" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "analiza_ai_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"odpowiedz_prowadzacego_id" integer NOT NULL,
	"rozpoznany_rodzaj" "rodzaj_odpowiedzi" NOT NULL,
	"pewnosc" numeric(3, 2) NOT NULL,
	"wymaga_weryfikacji" boolean NOT NULL,
	"zweryfikowana" boolean DEFAULT false NOT NULL,
	CONSTRAINT "analiza_ai_odpowiedzProwadzacegoId_unique" UNIQUE("odpowiedz_prowadzacego_id"),
	CONSTRAINT "analiza_ai_pewnosc_check" CHECK ("analiza_ai"."pewnosc" between 0 and 1)
);
--> statement-breakpoint
CREATE TABLE "analiza_ai_pozycja" (
	"analiza_ai_id" integer NOT NULL,
	"pozycja_propozycji_id" integer NOT NULL,
	CONSTRAINT "analiza_ai_pozycja_analiza_ai_id_pozycja_propozycji_id_pk" PRIMARY KEY("analiza_ai_id","pozycja_propozycji_id")
);
--> statement-breakpoint
CREATE TABLE "odpowiedz_prowadzacego" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "odpowiedz_prowadzacego_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"wersja_propozycji_id" integer NOT NULL,
	"data_otrzymania" timestamp with time zone NOT NULL,
	"kanal" "kanal_odpowiedzi" NOT NULL,
	"rodzaj" "rodzaj_odpowiedzi",
	"tresc" text,
	"zgoda_na_przekroczenie" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pozycja_propozycji" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "pozycja_propozycji_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"wersja_propozycji_id" integer NOT NULL,
	"powierzenie_zajec_id" integer,
	"kod_kursu" text NOT NULL,
	"nazwa_kursu" text NOT NULL,
	"forma" "rodzaj_zajec" NOT NULL,
	"liczba_godzin" integer NOT NULL,
	CONSTRAINT "pozycja_propozycji_liczba_godzin_check" CHECK ("pozycja_propozycji"."liczba_godzin" > 0)
);
--> statement-breakpoint
CREATE TABLE "rozwiazanie_uwagi" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rozwiazanie_uwagi_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"odpowiedz_prowadzacego_id" integer NOT NULL,
	"data_rozwiazania" timestamp with time zone NOT NULL,
	"sposob" "sposob_rozwiazania" NOT NULL,
	"uzasadnienie" text,
	"wersja_propozycji_id" integer,
	CONSTRAINT "rozwiazanie_uwagi_odpowiedzProwadzacegoId_unique" UNIQUE("odpowiedz_prowadzacego_id"),
	CONSTRAINT "rozwiazanie_uwagi_wersjaPropozycjiId_unique" UNIQUE("wersja_propozycji_id")
);
--> statement-breakpoint
CREATE TABLE "uwaga_do_pozycji" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "uwaga_do_pozycji_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"odpowiedz_prowadzacego_id" integer NOT NULL,
	"pozycja_propozycji_id" integer NOT NULL,
	"zadanie" "zadanie_zmiany" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wersja_propozycji" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "wersja_propozycji_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"prowadzacy_id" integer NOT NULL,
	"semestr_id" integer NOT NULL,
	"numer" integer NOT NULL,
	"data_wyslania" timestamp with time zone NOT NULL,
	"termin_odpowiedzi" date NOT NULL,
	"status" "status_propozycji" DEFAULT 'wyslana' NOT NULL,
	"data_akceptacji" date,
	"dodatkowa_informacja" text,
	"token" uuid DEFAULT gen_random_uuid() NOT NULL,
	CONSTRAINT "wersja_propozycji_token_unique" UNIQUE("token"),
	CONSTRAINT "wersja_propozycji_prowadzacyId_semestrId_numer_unique" UNIQUE("prowadzacy_id","semestr_id","numer"),
	CONSTRAINT "wersja_propozycji_numer_check" CHECK ("wersja_propozycji"."numer" >= 1)
);
--> statement-breakpoint
ALTER TABLE "etap" ADD CONSTRAINT "etap_plan_studiow_id_plan_studiow_id_fk" FOREIGN KEY ("plan_studiow_id") REFERENCES "public"."plan_studiow"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etap_kurs" ADD CONSTRAINT "etap_kurs_etap_id_etap_id_fk" FOREIGN KEY ("etap_id") REFERENCES "public"."etap"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etap_kurs" ADD CONSTRAINT "etap_kurs_kurs_id_kurs_id_fk" FOREIGN KEY ("kurs_id") REFERENCES "public"."kurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forma_zajec" ADD CONSTRAINT "forma_zajec_kurs_id_kurs_id_fk" FOREIGN KEY ("kurs_id") REFERENCES "public"."kurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kierunek" ADD CONSTRAINT "kierunek_wydzial_id_wydzial_id_fk" FOREIGN KEY ("wydzial_id") REFERENCES "public"."wydzial"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_studiow" ADD CONSTRAINT "plan_studiow_kierunek_id_kierunek_id_fk" FOREIGN KEY ("kierunek_id") REFERENCES "public"."kierunek"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instancja_planu" ADD CONSTRAINT "instancja_planu_plan_studiow_id_plan_studiow_id_fk" FOREIGN KEY ("plan_studiow_id") REFERENCES "public"."plan_studiow"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instancja_planu" ADD CONSTRAINT "instancja_planu_semestr_rozpoczecia_id_semestr_id_fk" FOREIGN KEY ("semestr_rozpoczecia_id") REFERENCES "public"."semestr"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_powierzen" ADD CONSTRAINT "plan_powierzen_instancja_planu_id_instancja_planu_id_fk" FOREIGN KEY ("instancja_planu_id") REFERENCES "public"."instancja_planu"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_powierzen" ADD CONSTRAINT "plan_powierzen_semestr_id_semestr_id_fk" FOREIGN KEY ("semestr_id") REFERENCES "public"."semestr"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "powierzenie_zajec" ADD CONSTRAINT "powierzenie_zajec_zapotrzebowanie_id_zapotrzebowanie_id_fk" FOREIGN KEY ("zapotrzebowanie_id") REFERENCES "public"."zapotrzebowanie"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "powierzenie_zajec" ADD CONSTRAINT "powierzenie_zajec_prowadzacy_id_prowadzacy_id_fk" FOREIGN KEY ("prowadzacy_id") REFERENCES "public"."prowadzacy"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semestr" ADD CONSTRAINT "semestr_rok_akademicki_id_rok_akademicki_id_fk" FOREIGN KEY ("rok_akademicki_id") REFERENCES "public"."rok_akademicki"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zapotrzebowanie" ADD CONSTRAINT "zapotrzebowanie_plan_powierzen_id_plan_powierzen_id_fk" FOREIGN KEY ("plan_powierzen_id") REFERENCES "public"."plan_powierzen"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zapotrzebowanie" ADD CONSTRAINT "zapotrzebowanie_forma_zajec_id_forma_zajec_id_fk" FOREIGN KEY ("forma_zajec_id") REFERENCES "public"."forma_zajec"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zgloszenie_dorobienia_grupy" ADD CONSTRAINT "zgloszenie_dorobienia_grupy_zapotrzebowanie_fk" FOREIGN KEY ("zapotrzebowanie_id") REFERENCES "public"."zapotrzebowanie"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ekspert_zewnetrzny" ADD CONSTRAINT "ekspert_zewnetrzny_prowadzacy_id_prowadzacy_id_fk" FOREIGN KEY ("prowadzacy_id") REFERENCES "public"."prowadzacy"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kompetencja" ADD CONSTRAINT "kompetencja_prowadzacy_id_prowadzacy_id_fk" FOREIGN KEY ("prowadzacy_id") REFERENCES "public"."prowadzacy"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kompetencja" ADD CONSTRAINT "kompetencja_kurs_id_kurs_id_fk" FOREIGN KEY ("kurs_id") REFERENCES "public"."kurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "konto_uzytkownika" ADD CONSTRAINT "konto_uzytkownika_prowadzacy_id_prowadzacy_id_fk" FOREIGN KEY ("prowadzacy_id") REFERENCES "public"."prowadzacy"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "konto_uzytkownika" ADD CONSTRAINT "konto_uzytkownika_wydzial_id_wydzial_id_fk" FOREIGN KEY ("wydzial_id") REFERENCES "public"."wydzial"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nauczyciel_akademicki" ADD CONSTRAINT "nauczyciel_akademicki_prowadzacy_id_prowadzacy_id_fk" FOREIGN KEY ("prowadzacy_id") REFERENCES "public"."prowadzacy"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "norma_pensum" ADD CONSTRAINT "norma_pensum_grupa_pracownicza_id_grupa_pracownicza_id_fk" FOREIGN KEY ("grupa_pracownicza_id") REFERENCES "public"."grupa_pracownicza"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencja_prowadzacego" ADD CONSTRAINT "preferencja_prowadzacego_prowadzacy_id_prowadzacy_id_fk" FOREIGN KEY ("prowadzacy_id") REFERENCES "public"."prowadzacy"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencja_prowadzacego" ADD CONSTRAINT "preferencja_prowadzacego_semestr_id_semestr_id_fk" FOREIGN KEY ("semestr_id") REFERENCES "public"."semestr"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencja_prowadzacego" ADD CONSTRAINT "preferencja_prowadzacego_kurs_id_kurs_id_fk" FOREIGN KEY ("kurs_id") REFERENCES "public"."kurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prowadzacy" ADD CONSTRAINT "prowadzacy_wydzial_id_wydzial_id_fk" FOREIGN KEY ("wydzial_id") REFERENCES "public"."wydzial"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roczne_rozliczenie_pensum" ADD CONSTRAINT "roczne_rozliczenie_pensum_nauczyciel_fk" FOREIGN KEY ("nauczyciel_akademicki_id") REFERENCES "public"."nauczyciel_akademicki"("prowadzacy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roczne_rozliczenie_pensum" ADD CONSTRAINT "roczne_rozliczenie_pensum_rok_fk" FOREIGN KEY ("rok_akademicki_id") REFERENCES "public"."rok_akademicki"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roczne_rozliczenie_pensum" ADD CONSTRAINT "roczne_rozliczenie_pensum_norma_fk" FOREIGN KEY ("norma_pensum_id") REFERENCES "public"."norma_pensum"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "znizka_pensum" ADD CONSTRAINT "znizka_pensum_rozliczenie_fk" FOREIGN KEY ("roczne_rozliczenie_pensum_id") REFERENCES "public"."roczne_rozliczenie_pensum"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analiza_ai" ADD CONSTRAINT "analiza_ai_odpowiedz_fk" FOREIGN KEY ("odpowiedz_prowadzacego_id") REFERENCES "public"."odpowiedz_prowadzacego"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analiza_ai_pozycja" ADD CONSTRAINT "analiza_ai_pozycja_analiza_ai_id_analiza_ai_id_fk" FOREIGN KEY ("analiza_ai_id") REFERENCES "public"."analiza_ai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analiza_ai_pozycja" ADD CONSTRAINT "analiza_ai_pozycja_pozycja_fk" FOREIGN KEY ("pozycja_propozycji_id") REFERENCES "public"."pozycja_propozycji"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odpowiedz_prowadzacego" ADD CONSTRAINT "odpowiedz_prowadzacego_wersja_fk" FOREIGN KEY ("wersja_propozycji_id") REFERENCES "public"."wersja_propozycji"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pozycja_propozycji" ADD CONSTRAINT "pozycja_propozycji_wersja_propozycji_id_wersja_propozycji_id_fk" FOREIGN KEY ("wersja_propozycji_id") REFERENCES "public"."wersja_propozycji"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pozycja_propozycji" ADD CONSTRAINT "pozycja_propozycji_powierzenie_zajec_id_powierzenie_zajec_id_fk" FOREIGN KEY ("powierzenie_zajec_id") REFERENCES "public"."powierzenie_zajec"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rozwiazanie_uwagi" ADD CONSTRAINT "rozwiazanie_uwagi_wersja_propozycji_id_wersja_propozycji_id_fk" FOREIGN KEY ("wersja_propozycji_id") REFERENCES "public"."wersja_propozycji"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rozwiazanie_uwagi" ADD CONSTRAINT "rozwiazanie_uwagi_odpowiedz_fk" FOREIGN KEY ("odpowiedz_prowadzacego_id") REFERENCES "public"."odpowiedz_prowadzacego"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uwaga_do_pozycji" ADD CONSTRAINT "uwaga_do_pozycji_pozycja_propozycji_id_pozycja_propozycji_id_fk" FOREIGN KEY ("pozycja_propozycji_id") REFERENCES "public"."pozycja_propozycji"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uwaga_do_pozycji" ADD CONSTRAINT "uwaga_do_pozycji_odpowiedz_fk" FOREIGN KEY ("odpowiedz_prowadzacego_id") REFERENCES "public"."odpowiedz_prowadzacego"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wersja_propozycji" ADD CONSTRAINT "wersja_propozycji_prowadzacy_id_prowadzacy_id_fk" FOREIGN KEY ("prowadzacy_id") REFERENCES "public"."prowadzacy"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wersja_propozycji" ADD CONSTRAINT "wersja_propozycji_semestr_id_semestr_id_fk" FOREIGN KEY ("semestr_id") REFERENCES "public"."semestr"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE VIEW "public"."v_plan_powierzen" AS (
  select
    pp.id,
    pp.instancja_planu_id,
    pp.semestr_id,
    pp.data_zatwierdzenia,
    pp.data_przekazania,
    pp.przyczyna_opoznienia,
    case when pp.data_zatwierdzenia is null then 'wPrzygotowaniu' else 'zatwierdzony' end as status
  from plan_powierzen pp
);--> statement-breakpoint
CREATE VIEW "public"."v_powierzenie_zajec" AS (
  select
    pz.id,
    pz.zapotrzebowanie_id,
    pz.prowadzacy_id,
    pz.liczba_godzin,
    pz.data_modyfikacji,
    coalesce(
      (pz.data_modyfikacji at time zone 'Europe/Warsaw')::date > pp.data_zatwierdzenia,
      false
    ) as po_zatwierdzeniu
  from powierzenie_zajec pz
  join zapotrzebowanie z on z.id = pz.zapotrzebowanie_id
  join plan_powierzen pp on pp.id = z.plan_powierzen_id
);--> statement-breakpoint
CREATE VIEW "public"."v_roczne_rozliczenie_pensum" AS (
  select
    r.id,
    r.nauczyciel_akademicki_id,
    r.rok_akademicki_id,
    b.pensum_bazowe,
    pz.pensum_po_znizkach,
    gp.godziny_powierzone,
    greatest(pz.pensum_po_znizkach - gp.godziny_powierzone, 0) as brakujace_godziny,
    greatest(gp.godziny_powierzone - pz.pensum_po_znizkach, 0) as godziny_ponadwymiarowe,
    floor(b.pensum_bazowe * (
      case when r.zgoda_prorektora
        then coalesce(n.limit_ze_zgoda_prorektora, n.limit_maksymalny)
        else n.limit_maksymalny
      end
    ) / 100.0)::integer as limit_godzin,
    gp.godziny_powierzone * 100 > b.pensum_bazowe * g.prog_zgody_pisemnej as wymaga_zgody_pisemnej
  from roczne_rozliczenie_pensum r
  join norma_pensum n on n.id = r.norma_pensum_id
  join grupa_pracownicza g on g.id = n.grupa_pracownicza_id
  cross join lateral (
    select round(r.wymiar_etatu * n.pensum_bazowe)::integer as pensum_bazowe
  ) b
  cross join lateral (
    select
      coalesce(sum(zn.liczba_godzin) filter (where zn.podstawa <> 'wazneZadaniaUczelni'), 0) as ograniczone,
      coalesce(sum(zn.liczba_godzin) filter (where zn.podstawa = 'wazneZadaniaUczelni'), 0) as wazne_zadania
    from znizka_pensum zn
    where zn.roczne_rozliczenie_pensum_id = r.id
  ) z
  cross join lateral (
    select greatest(
      greatest(
        b.pensum_bazowe - z.ograniczone,
        round(b.pensum_bazowe * g.min_pensum_po_znizkach / 100)
      ) - z.wazne_zadania,
      0
    )::integer as pensum_po_znizkach
  ) pz
  cross join lateral (
    select coalesce(sum(pw.liczba_godzin), 0)::integer as godziny_powierzone
    from powierzenie_zajec pw
    join zapotrzebowanie zp on zp.id = pw.zapotrzebowanie_id
    join plan_powierzen pp on pp.id = zp.plan_powierzen_id
    join semestr s on s.id = pp.semestr_id
    where pw.prowadzacy_id = r.nauczyciel_akademicki_id
      and s.rok_akademicki_id = r.rok_akademicki_id
  ) gp
);--> statement-breakpoint
CREATE VIEW "public"."v_semestr" AS (
  select
    s.id,
    s.rok_akademicki_id,
    s.rodzaj,
    r.oznaczenie || case s.rodzaj when 'zimowy' then '-Z' else '-L' end as oznaczenie
  from semestr s
  join rok_akademicki r on r.id = s.rok_akademicki_id
);--> statement-breakpoint
CREATE VIEW "public"."v_wersja_propozycji" AS (
  select
    w.id,
    w.prowadzacy_id,
    w.semestr_id,
    w.numer,
    w.status,
    w.numer = max(w.numer) over (partition by w.prowadzacy_id, w.semestr_id) as aktualna,
    coalesce(rr.wymaga_zgody_pisemnej, false) as wymaga_zgody_pisemnej
  from wersja_propozycji w
  join semestr s on s.id = w.semestr_id
  left join v_roczne_rozliczenie_pensum rr
    on rr.nauczyciel_akademicki_id = w.prowadzacy_id and rr.rok_akademicki_id = s.rok_akademicki_id
);--> statement-breakpoint
CREATE VIEW "public"."v_zapotrzebowanie" AS (
  select
    z.id,
    z.plan_powierzen_id,
    z.forma_zajec_id,
    z.liczba_studentow,
    z.rzeczywista_liczba_grup,
    g.liczba_grup,
    g.liczba_grup * f.liczba_godzin as liczba_godzin,
    g.liczba_grup * f.liczba_godzin - p.obsadzone as godziny_nieobsadzone
  from zapotrzebowanie z
  join forma_zajec f on f.id = z.forma_zajec_id
  join kurs k on k.id = f.kurs_id
  cross join lateral (
    select coalesce(z.rzeczywista_liczba_grup, greatest(1, z.liczba_studentow / case f.rodzaj
      when 'W' then case when k.ogolny then 70 else 30 end
      when 'C' then 25
      when 'S' then 15
      else 10
    end)) as liczba_grup
  ) g
  cross join lateral (
    select coalesce(sum(pz.liczba_godzin), 0)::integer as obsadzone
    from powierzenie_zajec pz
    where pz.zapotrzebowanie_id = z.id
  ) p
);