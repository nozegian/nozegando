-- Table privileges. Newer Supabase projects do not grant them by default:
-- each role gets only what it needs, and row level security narrows it further.

-- Nobody but the owner may truncate, reference or add triggers.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated, service_role;

-- The server (service_role) bypasses RLS and is used only by trusted server code.
grant select, insert, update, delete on all tables in schema public to service_role;

-- Visitors who are not logged in: public listings only.
grant select on public.venues, public.events, public.table_types to anon;

-- Logged-in users (rows limited by the policies).
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.venues, public.events, public.table_types, public.venue_promoters to authenticated;
grant select, insert, update on public.promoters to authenticated;
grant select, insert on public.booking_requests to authenticated;  -- changes go through functions

-- Promoter phone numbers must not be public: only the promoter, linked venues and admins read promoters.
drop policy "promoters: read approved" on public.promoters;
