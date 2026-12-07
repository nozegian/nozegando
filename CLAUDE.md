# Nozegando

Web app (PWA) to find nights out in Madrid and book club tables/VIP areas through a chatbot.
Clubs publish nights, tables and prices; table requests go to the club's promoters (PR / RRPP), who confirm them.
"Nozegando" is a working name. Full product spec (Italian): https://claude.ai/artifact/E7ihKD5p9MwFWx2dUt6Qpr

@AGENTS.md

## Stack
- Next.js 16 App Router + TypeScript + Tailwind CSS 4, `src/` layout. Middleware is called Proxy (`src/proxy.ts`).
- Supabase (Postgres + auth, migrations in `supabase/migrations`), Claude API for the chatbot (`src/app/api/chat/route.ts`, tools in `src/lib/chat/`), Vercel hosting. Stripe in a later phase.
- The chatbot needs `ANTHROPIC_API_KEY` as a server-side environment variable (Vercel). Never commit it.
- Notifications: database triggers write `notifications` rows on every request change (the bell, `/[lang]/notifications`). The site is an installable PWA (`src/app/manifest.ts`, `public/sw.js`, icons in `src/app/pwa/`). For web push, pg_net posts each new notification to `/api/push` when the Vault secrets `push_webhook_url` and `push_webhook_secret` exist; the route needs `VAPID_PRIVATE_KEY` and `PUSH_WEBHOOK_SECRET` (server-only, Vercel) and `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (in `.env`).

## Languages
- Locales: `es` (default), `it`, `en` — see `src/i18n/config.ts`.
- Every route lives under `src/app/[lang]/`. `src/proxy.ts` redirects unprefixed URLs using the `NEXT_LOCALE` cookie, then `Accept-Language`.
- All user-facing text goes in `src/i18n/dictionaries/{es,it,en}.json`. Add every new key to all three files; never hard-code UI text.
- Requests sent to promoters are always shown to them in Spanish.

## Rules
- The chatbot only proposes nights and tables that exist in the database; it never invents venues, prices or availability.
- Only the promoter confirms a booking; the app never promises availability.
- Over-18 only.
- A promoter has 3 hours to answer a request (1 hour if the night starts within 24 hours); then it expires (pg_cron job every 5 minutes).
- A venue with `owner_id` null is a listing managed by Nozegando: the admin and its linked promoters load nights and tables until the club signs up.
- A request goes to an active promoter of the club; with none, it stays unassigned and the admin answers it.
- Clubs without a published night take "general requests" (`table_inquiries`): date, group size, budget; a promoter answers with an offer.

## Commands
- `npm run dev` — local server
- `npm run lint` and `npm run build` — must pass before every commit
