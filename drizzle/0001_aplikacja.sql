CREATE TYPE "public"."rodzaj_innych_godzin" AS ENUM('pracaDyplomowa', 'opiekaNadDoktorantami', 'inne');--> statement-breakpoint
CREATE TYPE "public"."rodzaj_wiadomosci" AS ENUM('propozycja', 'przypomnienie', 'potwierdzenieOdpowiedzi', 'rozwiazanieUwagi', 'zatwierdzeniePlanu', 'dorobienieGrupy', 'kartaPowierzen');--> statement-breakpoint
CREATE TYPE "public"."status_wiadomosci" AS ENUM('oczekuje', 'wyslana', 'blad');--> statement-breakpoint
CREATE TABLE "inne_godziny" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "inne_godziny_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"roczne_rozliczenie_pensum_id" integer NOT NULL,
	"semestr" "rodzaj_semestru" NOT NULL,
	"rodzaj" "rodzaj_innych_godzin" NOT NULL,
	"opis" text,
	"liczba_godzin" integer NOT NULL,
	CONSTRAINT "inne_godziny_liczba_godzin_check" CHECK ("inne_godziny"."liczba_godzin" > 0)
);
--> statement-breakpoint
CREATE TABLE "wiadomosc" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "wiadomosc_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"wydzial_id" integer,
	"prowadzacy_id" integer,
	"semestr_id" integer,
	"wersja_propozycji_id" integer,
	"rodzaj" "rodzaj_wiadomosci" NOT NULL,
	"adresat" text NOT NULL,
	"temat" text NOT NULL,
	"tresc" text NOT NULL,
	"status" "status_wiadomosci" DEFAULT 'oczekuje' NOT NULL,
	"blad" text,
	"utworzono" timestamp with time zone DEFAULT now() NOT NULL,
	"wyslano" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "zdarzenie" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "zdarzenie_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"data" timestamp with time zone DEFAULT now() NOT NULL,
	"konto_id" integer,
	"wydzial_id" integer,
	"kto" text NOT NULL,
	"akcja" text NOT NULL,
	"opis" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"usos_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP VIEW "public"."v_wersja_propozycji";--> statement-breakpoint
DROP VIEW "public"."v_roczne_rozliczenie_pensum";--> statement-breakpoint
ALTER TABLE "powierzenie_zajec" ADD COLUMN "notatka" text;--> statement-breakpoint
ALTER TABLE "zapotrzebowanie" ADD COLUMN "notatka" text;--> statement-breakpoint
ALTER TABLE "zgloszenie_dorobienia_grupy" ADD COLUMN "odpowiedz" text;--> statement-breakpoint
ALTER TABLE "konto_uzytkownika" ADD COLUMN "adres_email" text;--> statement-breakpoint
ALTER TABLE "prowadzacy" ADD COLUMN "katedra" text;--> statement-breakpoint
ALTER TABLE "wersja_propozycji" ADD COLUMN "data_przypomnienia" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "inne_godziny" ADD CONSTRAINT "inne_godziny_rozliczenie_fk" FOREIGN KEY ("roczne_rozliczenie_pensum_id") REFERENCES "public"."roczne_rozliczenie_pensum"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiadomosc" ADD CONSTRAINT "wiadomosc_wydzial_id_wydzial_id_fk" FOREIGN KEY ("wydzial_id") REFERENCES "public"."wydzial"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiadomosc" ADD CONSTRAINT "wiadomosc_prowadzacy_id_prowadzacy_id_fk" FOREIGN KEY ("prowadzacy_id") REFERENCES "public"."prowadzacy"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiadomosc" ADD CONSTRAINT "wiadomosc_semestr_id_semestr_id_fk" FOREIGN KEY ("semestr_id") REFERENCES "public"."semestr"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wiadomosc" ADD CONSTRAINT "wiadomosc_wersja_propozycji_id_wersja_propozycji_id_fk" FOREIGN KEY ("wersja_propozycji_id") REFERENCES "public"."wersja_propozycji"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zdarzenie" ADD CONSTRAINT "zdarzenie_konto_id_konto_uzytkownika_id_fk" FOREIGN KEY ("konto_id") REFERENCES "public"."konto_uzytkownika"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zdarzenie" ADD CONSTRAINT "zdarzenie_wydzial_id_wydzial_id_fk" FOREIGN KEY ("wydzial_id") REFERENCES "public"."wydzial"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "wiadomosc_wydzial_id_utworzono_index" ON "wiadomosc" USING btree ("wydzial_id","utworzono");--> statement-breakpoint
CREATE INDEX "zdarzenie_wydzial_id_data_index" ON "zdarzenie" USING btree ("wydzial_id","data");--> statement-breakpoint
CREATE INDEX "account_user_id_index" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_index" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_index" ON "verification" USING btree ("identifier");--> statement-breakpoint
ALTER TABLE "konto_uzytkownika" ADD CONSTRAINT "konto_uzytkownika_adresEmail_unique" UNIQUE("adres_email");--> statement-breakpoint
CREATE VIEW "public"."v_roczne_rozliczenie_pensum" AS (
  select
    r.id,
    r.nauczyciel_akademicki_id,
    r.rok_akademicki_id,
    b.pensum_bazowe,
    pz.pensum_po_znizkach,
    gp.godziny_powierzone,
    gi.godziny_inne,
    gr.godziny_razem,
    greatest(pz.pensum_po_znizkach - gr.godziny_razem, 0) as brakujace_godziny,
    greatest(gr.godziny_razem - pz.pensum_po_znizkach, 0) as godziny_ponadwymiarowe,
    floor(b.pensum_bazowe * (
      case when r.zgoda_prorektora
        then coalesce(n.limit_ze_zgoda_prorektora, n.limit_maksymalny)
        else n.limit_maksymalny
      end
    ) / 100.0)::integer as limit_godzin,
    gr.godziny_razem * 100 > b.pensum_bazowe * g.prog_zgody_pisemnej as wymaga_zgody_pisemnej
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
  cross join lateral (
    select coalesce(sum(ig.liczba_godzin), 0)::integer as godziny_inne
    from inne_godziny ig
    where ig.roczne_rozliczenie_pensum_id = r.id
  ) gi
  cross join lateral (select gp.godziny_powierzone + gi.godziny_inne as godziny_razem) gr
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
);
