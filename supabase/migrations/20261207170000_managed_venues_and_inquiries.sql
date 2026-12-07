-- Nozegando: club directory managed by the admin, promoters loading nights,
-- generic table requests ("inquiries") and a daily chatbot quota.
--
-- A venue with no owner (owner_id is null) is a listing managed by Nozegando:
-- the admin creates it, and the admin and the promoters linked to it load its
-- nights and tables. When the club signs up, the admin hands it the listing.

-- ---------------------------------------------------------------------------
-- Venues: optional owner, music and links
-- ---------------------------------------------------------------------------
alter table public.venues alter column owner_id drop not null;
alter table public.venues add column genres text[] not null default '{}';
alter table public.venues add column website text;
alter table public.venues add column instagram text;

-- Who can load nights and tables for a venue: its owner, an admin, or an
-- active promoter of a venue that no club has claimed yet.
create function public.can_manage_venue(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.owns_venue(target)
      or public.is_admin()
      or (public.works_for_venue(target)
          and exists (select 1 from public.venues where id = target and owner_id is null));
$$;

create policy "venues: admin creates" on public.venues
  for insert to authenticated with check (public.is_admin());

drop policy "events: venue creates" on public.events;
drop policy "events: venue updates" on public.events;
drop policy "events: venue deletes" on public.events;
create policy "events: managers create" on public.events
  for insert to authenticated with check (public.can_manage_venue(venue_id));
create policy "events: managers update" on public.events
  for update to authenticated using (public.can_manage_venue(venue_id))
  with check (public.can_manage_venue(venue_id));
create policy "events: managers delete" on public.events
  for delete to authenticated using (public.can_manage_venue(venue_id));

drop policy "table_types: venue creates" on public.table_types;
drop policy "table_types: venue updates" on public.table_types;
drop policy "table_types: venue deletes" on public.table_types;
create policy "table_types: managers create" on public.table_types
  for insert to authenticated with check (public.can_manage_venue(public.venue_of_event(event_id)));
create policy "table_types: managers update" on public.table_types
  for update to authenticated using (public.can_manage_venue(public.venue_of_event(event_id)))
  with check (public.can_manage_venue(public.venue_of_event(event_id)));
create policy "table_types: managers delete" on public.table_types
  for delete to authenticated using (public.can_manage_venue(public.venue_of_event(event_id)));

-- ---------------------------------------------------------------------------
-- Generic table requests: a date at a club, without a published night
-- ---------------------------------------------------------------------------
create type public.inquiry_status as enum (
  'pending',    -- waiting for the promoter (or the admin)
  'offered',    -- promoter sent an offer
  'accepted',   -- user accepted the offer
  'rejected',   -- promoter declined
  'cancelled',  -- user cancelled
  'expired'     -- nobody answered in time
);

create table public.table_inquiries (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  venue_id           uuid not null references public.venues (id) on delete cascade,
  night_date         date not null,
  guests             smallint not null check (guests between 1 and 50),
  budget_cents       integer check (budget_cents >= 0),
  arrival_time       time,
  contact_name       text not null check (length(trim(contact_name)) > 0),
  contact_phone      text not null check (length(trim(contact_phone)) > 0),
  notes              text,
  promoter_id        uuid references public.promoters (id) on delete set null,  -- null: the admin answers
  status             public.inquiry_status not null default 'pending',
  offer_message      text,
  offer_price_cents  integer check (offer_price_cents >= 0),
  expires_at         timestamptz,
  responded_at       timestamptz,
  created_at         timestamptz not null default now()
);
create index table_inquiries_user_idx on public.table_inquiries (user_id);
create index table_inquiries_promoter_idx on public.table_inquiries (promoter_id, status);
create index table_inquiries_venue_idx on public.table_inquiries (venue_id);

-- A night is taken to start at 23:00 Madrid time on its date.
create function public.inquiry_night_start(night date) returns timestamptz
language sql immutable set search_path = '' as $$
  select (night + time '23:00') at time zone 'Europe/Madrid';
$$;

create function public.prepare_table_inquiry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today   date := (now() at time zone 'Europe/Madrid')::date;
  birth   date;
  chosen  uuid;
begin
  if not exists (select 1 from public.venues where id = new.venue_id and status = 'approved') then
    raise exception 'This club is not available';
  end if;
  if new.night_date < today or new.night_date > today + 90 then
    raise exception 'Pick a date between today and the next 90 days';
  end if;

  select birth_date into birth from public.profiles where id = new.user_id;
  if birth is null or birth > (current_date - interval '18 years') then
    raise exception 'You must be 18 or older to book';
  end if;

  -- The active approved promoter of the club with the least pending work;
  -- with none, the request stays unassigned and the admin answers it.
  select p.id into chosen
  from public.venue_promoters vp
  join public.promoters p on p.id = vp.promoter_id
  where vp.venue_id = new.venue_id and vp.active and p.status = 'approved'
  order by (select count(*) from public.booking_requests b
            where b.promoter_id = p.id and b.status = 'pending')
         + (select count(*) from public.table_inquiries i
            where i.promoter_id = p.id and i.status = 'pending'),
           random()
  limit 1;

  new.promoter_id := chosen;
  new.status := 'pending';
  new.offer_message := null;
  new.offer_price_cents := null;
  new.responded_at := null;
  -- 3 hours to answer, or 1 hour when the night starts within 24 hours.
  new.expires_at := now() + case
    when public.inquiry_night_start(new.night_date) < now() + interval '24 hours'
    then interval '1 hour' else interval '3 hours' end;
  new.created_at := now();
  return new;
end;
$$;
create trigger table_inquiries_prepare
  before insert on public.table_inquiries
  for each row execute function public.prepare_table_inquiry();

-- Promoter (or admin): 'offer' (with a message, optionally a price) or 'reject'.
create function public.respond_to_inquiry(
  inquiry_id uuid,
  action text,
  message text default null,
  price_cents integer default null
) returns public.table_inquiries
language plpgsql security definer set search_path = '' as $$
declare
  req public.table_inquiries;
begin
  select * into req from public.table_inquiries where id = inquiry_id for update;
  if req.id is null
     or not (public.is_admin() or coalesce(req.promoter_id = public.my_promoter_id(), false)) then
    raise exception 'Request not found';
  end if;
  if req.status <> 'pending' or req.expires_at < now() then
    raise exception 'This request can no longer be answered';
  end if;

  if action = 'offer' then
    if message is null or length(trim(message)) = 0 then
      raise exception 'Describe the offer';
    end if;
    if price_cents is not null and price_cents < 0 then
      raise exception 'The price cannot be negative';
    end if;
    update public.table_inquiries
       set status = 'offered', offer_message = trim(message), offer_price_cents = price_cents,
           responded_at = now()
     where id = req.id returning * into req;
  elsif action = 'reject' then
    update public.table_inquiries
       set status = 'rejected', offer_message = nullif(trim(coalesce(message, '')), ''),
           responded_at = now()
     where id = req.id returning * into req;
  else
    raise exception 'Unknown action %', action;
  end if;
  return req;
end;
$$;

-- User: 'accept' the offer, or 'cancel'.
create function public.update_my_inquiry(inquiry_id uuid, action text)
returns public.table_inquiries
language plpgsql security definer set search_path = '' as $$
declare
  req public.table_inquiries;
begin
  select * into req from public.table_inquiries where id = inquiry_id for update;
  if req.id is null or req.user_id <> auth.uid() then
    raise exception 'Request not found';
  end if;

  if action = 'accept' then
    if req.status <> 'offered' then
      raise exception 'There is no offer to accept';
    end if;
    update public.table_inquiries set status = 'accepted' where id = req.id returning * into req;
  elsif action = 'cancel' then
    if req.status not in ('pending', 'offered', 'accepted') then
      raise exception 'This request cannot be cancelled';
    end if;
    update public.table_inquiries set status = 'cancelled' where id = req.id returning * into req;
  else
    raise exception 'Unknown action %', action;
  end if;
  return req;
end;
$$;

-- The expiry job now covers both kinds of request.
create or replace function public.expire_overdue_bookings() returns integer
language sql security definer set search_path = '' as $$
  with done_bookings as (
    update public.booking_requests set status = 'expired'
    where status = 'pending' and expires_at < now()
    returning 1
  ), done_inquiries as (
    update public.table_inquiries set status = 'expired'
    where status = 'pending' and expires_at < now()
    returning 1
  )
  select ((select count(*) from done_bookings) + (select count(*) from done_inquiries))::integer;
$$;
revoke execute on function public.expire_overdue_bookings() from public, anon, authenticated;

alter table public.table_inquiries enable row level security;

create policy "table_inquiries: user creates own" on public.table_inquiries
  for insert to authenticated with check (user_id = auth.uid());
create policy "table_inquiries: read" on public.table_inquiries
  for select to authenticated using (
    user_id = auth.uid()
    or promoter_id = public.my_promoter_id()
    or public.owns_venue(venue_id)
    or public.is_admin()
  );

grant select, insert on public.table_inquiries to authenticated;
grant select, insert, update, delete on public.table_inquiries to service_role;

-- ---------------------------------------------------------------------------
-- Chatbot quota: messages per user per day (Madrid time)
-- ---------------------------------------------------------------------------
create table public.chat_usage (
  user_id   uuid not null references public.profiles (id) on delete cascade,
  day       date not null,
  messages  integer not null default 0,
  primary key (user_id, day)
);
alter table public.chat_usage enable row level security;  -- no policies: only the function below
grant select, insert, update, delete on public.chat_usage to service_role;

-- Counts one chatbot message; false when today's limit is used up.
create function public.consume_chat_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  daily_limit constant integer := 60;
  used integer;
begin
  if auth.uid() is null then
    return false;
  end if;
  insert into public.chat_usage as u (user_id, day, messages)
  values (auth.uid(), (now() at time zone 'Europe/Madrid')::date, 1)
  on conflict (user_id, day) do update set messages = u.messages + 1
  returning messages into used;
  return used <= daily_limit;
end;
$$;

revoke execute on function public.can_manage_venue(uuid) from public, anon;
grant execute on function public.can_manage_venue(uuid) to authenticated;
revoke execute on function public.prepare_table_inquiry() from public, anon, authenticated;
revoke execute on function public.respond_to_inquiry(uuid, text, text, integer) from public, anon;
grant execute on function public.respond_to_inquiry(uuid, text, text, integer) to authenticated;
revoke execute on function public.update_my_inquiry(uuid, text) from public, anon;
grant execute on function public.update_my_inquiry(uuid, text) to authenticated;
revoke execute on function public.consume_chat_quota() from public, anon;
grant execute on function public.consume_chat_quota() to authenticated;
