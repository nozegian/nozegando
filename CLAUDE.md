# Nozegando

Web app (PWA) to find nights out in Madrid and book club tables/VIP areas through a chatbot.
Clubs publish nights, tables and prices; table requests go to the club's promoters (PR / RRPP), who confirm them.
"Nozegando" is a working name. Full product spec (Italian): https://claude.ai/artifact/E7ihKD5p9MwFWx2dUt6Qpr

@AGENTS.md

## Stack
- Next.js 16 App Router + TypeScript + Tailwind CSS 4, `src/` layout. Middleware is called Proxy (`src/proxy.ts`).
- Planned: Supabase (Postgres + auth), Claude API for the chatbot, Vercel hosting, Stripe in a later phase.

## Languages
- Locales: `es` (default), `it`, `en` — see `src/i18n/config.ts`.
- Every route lives under `src/app/[lang]/`. `src/proxy.ts` redirects unprefixed URLs using the `NEXT_LOCALE` cookie, then `Accept-Language`.
- All user-facing text goes in `src/i18n/dictionaries/{es,it,en}.json`. Add every new key to all three files; never hard-code UI text.
- Requests sent to promoters are always shown to them in Spanish.

## Rules
- The chatbot only proposes nights and tables that exist in the database; it never invents venues, prices or availability.
- Only the promoter confirms a booking; the app never promises availability.
- Over-18 only.
- A promoter has 3 hours to answer a request (1 hour if the night starts within 24 hours); then it expires.

## Commands
- `npm run dev` — local server
- `npm run lint` and `npm run build` — must pass before every commit
