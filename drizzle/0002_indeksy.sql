CREATE INDEX "plan_powierzen_semestr_id_index" ON "plan_powierzen" USING btree ("semestr_id");--> statement-breakpoint
CREATE INDEX "powierzenie_zajec_zapotrzebowanie_id_index" ON "powierzenie_zajec" USING btree ("zapotrzebowanie_id");--> statement-breakpoint
CREATE INDEX "powierzenie_zajec_prowadzacy_id_index" ON "powierzenie_zajec" USING btree ("prowadzacy_id");--> statement-breakpoint
CREATE INDEX "zgloszenie_dorobienia_grupy_zapotrzebowanie_id_index" ON "zgloszenie_dorobienia_grupy" USING btree ("zapotrzebowanie_id");--> statement-breakpoint
CREATE INDEX "inne_godziny_roczne_rozliczenie_pensum_id_index" ON "inne_godziny" USING btree ("roczne_rozliczenie_pensum_id");--> statement-breakpoint
CREATE INDEX "kompetencja_kurs_id_index" ON "kompetencja" USING btree ("kurs_id");--> statement-breakpoint
CREATE INDEX "znizka_pensum_roczne_rozliczenie_pensum_id_index" ON "znizka_pensum" USING btree ("roczne_rozliczenie_pensum_id");--> statement-breakpoint
CREATE INDEX "odpowiedz_prowadzacego_wersja_propozycji_id_index" ON "odpowiedz_prowadzacego" USING btree ("wersja_propozycji_id");--> statement-breakpoint
CREATE INDEX "pozycja_propozycji_wersja_propozycji_id_index" ON "pozycja_propozycji" USING btree ("wersja_propozycji_id");--> statement-breakpoint
CREATE INDEX "pozycja_propozycji_powierzenie_zajec_id_index" ON "pozycja_propozycji" USING btree ("powierzenie_zajec_id");--> statement-breakpoint
CREATE INDEX "uwaga_do_pozycji_odpowiedz_prowadzacego_id_index" ON "uwaga_do_pozycji" USING btree ("odpowiedz_prowadzacego_id");