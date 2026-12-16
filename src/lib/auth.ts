import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { nextCookies } from "better-auth/next-js";
import { usosAuth } from "better-auth-usos";
import { z } from "zod";
import { db } from "@/db/client";
import { account, session, user, verification } from "@/db/schema";
import { przygotujKonto, znajdzKontoPoLoginie } from "@/server/konta";

const adres = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const lokalnie = ["localhost", "127.0.0.1"].includes(new URL(adres).hostname);

export const usosSkonfigurowany = Boolean(process.env.USOS_CONSUMER_KEY && process.env.USOS_CONSUMER_SECRET);
export const logowanieTestoweWlaczone = process.env.LOGOWANIE_TESTOWE === "1" && lokalnie;

const logowanieTestowe = () => ({
  id: "logowanie-testowe",
  endpoints: {
    zalogujTestowo: createAuthEndpoint(
      "/logowanie-testowe",
      { method: "POST", body: z.object({ login: z.string() }) },
      async (ctx) => {
        const konto = await znajdzKontoPoLoginie(ctx.body.login);
        if (!konto?.aktywne || !konto.adresEmail) throw new APIError("NOT_FOUND", { message: "Nie ma takiego konta." });
        const { internalAdapter } = ctx.context;
        const istniejacy = await internalAdapter.findUserByEmail(konto.adresEmail);
        const uzytkownik =
          istniejacy?.user ??
          (await internalAdapter.createUser(
            { email: konto.adresEmail, emailVerified: true, name: konto.login },
            { method: "logowanie-testowe" },
          ));
        const sesja = await internalAdapter.createSession(uzytkownik.id);
        await setSessionCookie(ctx, { session: sesja, user: uzytkownik });
        return ctx.json({ ok: true });
      },
    ),
  },
});

export const auth = betterAuth({
  baseURL: adres,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification } }),
  user: { additionalFields: { usosId: { type: "string", required: false, input: false } } },
  telemetry: { enabled: false },
  plugins: [
    ...(usosSkonfigurowany
      ? [
          usosAuth({
            usosBaseUrl: process.env.USOS_BASE_URL || "https://apps.usos.pwr.edu.pl",
            consumerKey: process.env.USOS_CONSUMER_KEY!,
            consumerSecret: process.env.USOS_CONSUMER_SECRET!,
            emailDomain: process.env.USOS_EMAIL_DOMAIN || "student.pwr.edu.pl",
            scopes: "studies|email",
            userFields: (profil) => {
              // Bez tego wtyczka połączyłaby wszystkich takich użytkowników w jedno konto „null@domena”.
              if (!profil.email && !profil.student_number) {
                throw new APIError("FORBIDDEN", { message: "USOS nie udostępnił adresu e-mail." });
              }
              return { usosId: profil.id };
            },
            onSuccess: async (uzytkownik) => {
              await przygotujKonto(uzytkownik.email);
              return "/pulpit";
            },
          }),
        ]
      : []),
    ...(logowanieTestoweWlaczone ? [logowanieTestowe()] : []),
    nextCookies(),
  ],
});
