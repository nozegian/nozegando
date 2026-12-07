-- Nozegando: initial schema.
-- Clubs (venues) publish nights (events) and table types; users send booking
-- requests that go to one of the venue's promoters, who confirms them.
-- Venues and promoters sign up freely and stay "pending" until an admin approves them.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.approval_status as enum ('pending', 'approved', 'rejected');

create type public.booking_status as enum (
  'pending',               -- waiting for the promoter
  'confirmed',             -- promoter confirmed the requested table
  'rejected',              -- promoter declined
  'alternative_proposed',  -- promoter proposed another table or price
  'accepted',              -- user accepted the alternative (booking is on)
  'cancelled',             -- user cancelled
  'expired'                -- promoter did not answer in time
);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  phone       text,
  locale      text not null default 'es' check (locale in ('es', 'it', 'en')),
  birth_date  date,
  is_admin    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table public.venues (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references public.profiles (id) on delete cascade,
  name         text not null check (length(trim(name)) > 0),
  address      text,
  district     text,
  -- Descriptions per language: {"es": "...", "it": "...", "en": "..."}
  description  jsonb not null default '{}'::jsonb,
  min_age      smallint not null default 18 check (min_age >= 18),
  photo_url    text,
  status       public.approval_status not null default 'pending',
  created_at   timestamptz not null default now()
);
create index venues_owner_idx on public.venues (owner_id);

create table public.promoters (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null unique references public.profiles (id) on delete cascade,
  display_name  text not null check (length(trim(display_name)) > 0),
  phone         text,
  status        public.approval_status not null default 'pending',
  created_at    timestamptz not null default now()
);

-- Which promoters work for which venue. Created by the venue (invitation).
create table public.venue_promoters (
  venue_id     uuid not null references public.venues (id) on delete cascade,
  promoter_id  uuid not null references public.promoters (id) on delete cascade,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  primary key (venue_id, promoter_id)
);
create index venue_promoters_promoter_idx on public.venue_promoters (promoter_id);

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  venue_id    uuid not null references public.venues (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  genres      text[] not null default '{}',
  lineup      text,
  dress_code  text,
  photo_url   text,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index events_venue_idx on public.events (venue_id);
create index events_starts_idx on public.events (starts_at);

create table public.table_types (
  id               uuid primary key default gen_random_uuid(),
  event_id         uuid not null references public.events (id) on delete cascade,
  name             text not null check (length(trim(name)) > 0),  -- e.g. "Pista", "VIP", "Privé"
  min_guests       smallint not null check (min_guests > 0),
  max_guests       smallint not null,
  price_cents      integer not null check (price_cents >= 0),
  min_spend_cents  integer not null default 0 check (min_spend_cents >= 0),
  includes         text,                                          -- e.g. "2 bottiglie"
  quantity         smallint not null check (quantity >= 0),       -- how many of these tables exist
  created_at       timestamptz not null default now(),
  check (max_guests >= min_guests)
);
create index table_types_event_idx on public.table_types (event_id);

create table public.booking_requests (
  id                         uuid primary key default gen_random_uuid(),
  user_id                    uuid not null references public.profiles (id) on delete cascade,
  event_id                   uuid not null references public.events (id) on delete cascade,
  table_type_id              uuid not null references public.table_types (id) on delete cascade,
  promoter_id                uuid references public.promoters (id) on delete set null,
  guests                     smallint not null check (guests > 0),
  arrival_time               time,
  contact_name               text not null check (length(trim(contact_name)) > 0),
  contact_phone              text not null check (length(trim(contact_phone)) > 0),
  notes                      text,
  status                     public.booking_status not null default 'pending',
  alternative_table_type_id  uuid references public.table_types (id) on delete set null,
  promoter_message           text,
  expires_at                 timestamptz,
  responded_at               timestamptz,
  created_at                 timestamptz not null default now()
);
create index booking_requests_user_idx on public.booking_requests (user_id);
create index booking_requests_promoter_idx on public.booking_requests (promoter_id, status);
create index booking_requests_event_idx on public.booking_requests (event_id);

-- ---------------------------------------------------------------------------
-- Helper functions (security definer so policies can use them without recursion)
-- ---------------------------------------------------------------------------
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create function public.owns_venue(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.venues where id = target and owner_id = auth.uid());
$$;

create function public.my_promoter_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.promoters where profile_id = auth.uid();
$$;

create function public.works_for_venue(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.venue_promoters vp
    join public.promoters p on p.id = vp.promoter_id
    where vp.venue_id = target and vp.active and p.profile_id = auth.uid()
  );
$$;

create function public.event_is_public(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e join public.venues v on v.id = e.venue_id
    where e.id = target and e.published and v.status = 'approved'
  );
$$;

create function public.venue_of_event(target uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select venue_id from public.events where id = target;
$$;

-- Tables still free for a table type: quantity minus bookings that hold a table.
create function public.tables_available(target uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(
    tt.quantity - (
      select count(*) from public.booking_requests b
      where (b.status = 'confirmed' and b.table_type_id = tt.id)
         or (b.status = 'accepted' and coalesce(b.alternative_table_type_id, b.table_type_id) = tt.id)
    ),
    0
  )::integer
  from public.table_types tt where tt.id = target;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- Every new auth user gets a profile.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, locale)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone'),
    case when new.raw_user_meta_data ->> 'locale' in ('es', 'it', 'en')
         then new.raw_user_meta_data ->> 'locale' else 'es' end
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only admins may change is_admin.
create function public.guard_profile_admin_flag() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_admin is distinct from old.is_admin
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only an admin can change admin rights';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_admin
  before update on public.profiles
  for each row execute function public.guard_profile_admin_flag();

-- New venues and promoters always start pending; only admins change approval status.
create function public.guard_approval_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;  -- server-side jobs and admins
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
  elsif new.status is distinct from old.status then
    raise exception 'Only an admin can approve or reject';
  end if;
  return new;
end;
$$;
create trigger venues_guard_status
  before insert or update on public.venues
  for each row execute function public.guard_approval_status();
create trigger promoters_guard_status
  before insert or update on public.promoters
  for each row execute function public.guard_approval_status();

-- A venue cannot be handed over to someone else by its owner.
create function public.guard_venue_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is distinct from old.owner_id
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'The owner of a venue cannot be changed';
  end if;
  return new;
end;
$$;
create trigger venues_guard_owner
  before update on public.venues
  for each row execute function public.guard_venue_owner();

-- New booking requests: validate, force the starting state, pick a promoter, set the deadline.
create function public.prepare_booking_request() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tt        public.table_types;
  ev        public.events;
  birth     date;
  chosen    uuid;
begin
  select * into tt from public.table_types where id = new.table_type_id;
  if tt.id is null or tt.event_id <> new.event_id then
    raise exception 'The table does not belong to this night';
  end if;

  select * into ev from public.events where id = new.event_id;
  if not public.event_is_public(ev.id) or ev.ends_at <= now() then
    raise exception 'This night is not open for bookings';
  end if;

  if new.guests < tt.min_guests or new.guests > tt.max_guests then
    raise exception 'This table is for % to % people', tt.min_guests, tt.max_guests;
  end if;

  if public.tables_available(tt.id) <= 0 then
    raise exception 'No tables of this type are left';
  end if;

  select birth_date into birth from public.profiles where id = new.user_id;
  if birth is null or birth > (current_date - interval '18 years') then
    raise exception 'You must be 18 or older to book';
  end if;

  -- Keep the promoter the user picked if they work for this venue,
  -- otherwise the active approved promoter with the fewest pending requests.
  if new.promoter_id is not null and exists (
    select 1 from public.venue_promoters vp join public.promoters p on p.id = vp.promoter_id
    where vp.venue_id = ev.venue_id and vp.promoter_id = new.promoter_id
      and vp.active and p.status = 'approved'
  ) then
    chosen := new.promoter_id;
  else
    select p.id into chosen
    from public.venue_promoters vp
    join public.promoters p on p.id = vp.promoter_id
    where vp.venue_id = ev.venue_id and vp.active and p.status = 'approved'
    order by (select count(*) from public.booking_requests b
              where b.promoter_id = p.id and b.status = 'pending'), random()
    limit 1;
  end if;
  if chosen is null then
    raise exception 'This venue has no promoter available right now';
  end if;

  new.promoter_id := chosen;
  new.status := 'pending';
  new.alternative_table_type_id := null;
  new.promoter_message := null;
  new.responded_at := null;
  -- Promoters get 30 minutes, or 10 when the night starts within 24 hours.
  new.expires_at := now() + case when ev.starts_at < now() + interval '24 hours'
                                 then interval '10 minutes' else interval '30 minutes' end;
  new.created_at := now();
  return new;
end;
$$;
create trigger booking_requests_prepare
  before insert on public.booking_requests
  for each row execute function public.prepare_booking_request();

-- ---------------------------------------------------------------------------
-- Booking state changes (the only way to update a request)
-- ---------------------------------------------------------------------------

-- Promoter answers: 'confirm', 'reject' or 'propose' (with another table of the same night).
create function public.respond_to_booking(
  request_id uuid,
  action text,
  alternative uuid default null,
  message text default null
) returns public.booking_requests
language plpgsql security definer set search_path = '' as $$
declare
  req public.booking_requests;
begin
  select * into req from public.booking_requests where id = request_id for update;
  if req.id is null or req.promoter_id is distinct from public.my_promoter_id() then
    raise exception 'Request not found';
  end if;
  if req.status <> 'pending' then
    raise exception 'This request has already been answered';
  end if;

  if action = 'confirm' then
    if public.tables_available(req.table_type_id) <= 0 then
      raise exception 'No tables of this type are left';
    end if;
    req.status := 'confirmed';
  elsif action = 'reject' then
    req.status := 'rejected';
  elsif action = 'propose' then
    if alternative is null or not exists (
      select 1 from public.table_types where id = alternative and event_id = req.event_id
    ) then
      raise exception 'The alternative must be a table of the same night';
    end if;
    req.status := 'alternative_proposed';
    req.alternative_table_type_id := alternative;
  else
    raise exception 'Unknown action %', action;
  end if;

  update public.booking_requests
     set status = req.status,
         alternative_table_type_id = req.alternative_table_type_id,
         promoter_message = message,
         responded_at = now()
   where id = req.id
  returning * into req;
  return req;
end;
$$;

-- User: 'accept' an alternative, or 'cancel' a request.
create function public.update_my_booking(request_id uuid, action text)
returns public.booking_requests
language plpgsql security definer set search_path = '' as $$
declare
  req public.booking_requests;
begin
  select * into req from public.booking_requests where id = request_id for update;
  if req.id is null or req.user_id <> auth.uid() then
    raise exception 'Request not found';
  end if;

  if action = 'accept' then
    if req.status <> 'alternative_proposed' then
      raise exception 'There is no alternative to accept';
    end if;
    if public.tables_available(req.alternative_table_type_id) <= 0 then
      raise exception 'The proposed table is no longer available';
    end if;
    update public.booking_requests set status = 'accepted' where id = req.id returning * into req;
  elsif action = 'cancel' then
    if req.status not in ('pending', 'confirmed', 'alternative_proposed', 'accepted') then
      raise exception 'This request cannot be cancelled';
    end if;
    update public.booking_requests set status = 'cancelled' where id = req.id returning * into req;
  else
    raise exception 'Unknown action %', action;
  end if;
  return req;
end;
$$;

-- Server-side job: mark unanswered requests as expired (scheduled in a later phase).
create function public.expire_overdue_bookings() returns integer
language sql security definer set search_path = '' as $$
  with done as (
    update public.booking_requests set status = 'expired'
    where status = 'pending' and expires_at < now()
    returning 1
  )
  select count(*)::integer from done;
$$;

revoke execute on function public.expire_overdue_bookings() from public, anon, authenticated;
revoke execute on function public.respond_to_booking(uuid, text, uuid, text) from public, anon;
revoke execute on function public.update_my_booking(uuid, text) from public, anon;
grant execute on function public.respond_to_booking(uuid, text, uuid, text) to authenticated;
grant execute on function public.update_my_booking(uuid, text) to authenticated;
-- Trigger functions are never called directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_profile_admin_flag() from public, anon, authenticated;
revoke execute on function public.guard_approval_status() from public, anon, authenticated;
revoke execute on function public.guard_venue_owner() from public, anon, authenticated;
revoke execute on function public.prepare_booking_request() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.venues            enable row level security;
alter table public.promoters         enable row level security;
alter table public.venue_promoters   enable row level security;
alter table public.events            enable row level security;
alter table public.table_types       enable row level security;
alter table public.booking_requests  enable row level security;

-- Profiles: you see and edit your own; admins see all.
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles: update own or admin" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Venues: approved ones are public; owners and admins see their own / all.
create policy "venues: read approved" on public.venues
  for select to anon, authenticated using (status = 'approved');
create policy "venues: read own, staff or admin" on public.venues
  for select to authenticated
  using (owner_id = auth.uid() or public.works_for_venue(id) or public.is_admin());
create policy "venues: create own" on public.venues
  for insert to authenticated with check (owner_id = auth.uid());
create policy "venues: update own or admin" on public.venues
  for update to authenticated using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy "venues: delete own or admin" on public.venues
  for delete to authenticated using (owner_id = auth.uid() or public.is_admin());

-- Promoters: you manage your own profile; venues see the promoters linked to them.
create policy "promoters: read own, linked venues or admin" on public.promoters
  for select to authenticated using (
    profile_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.venue_promoters vp
               where vp.promoter_id = promoters.id and public.owns_venue(vp.venue_id))
  );
create policy "promoters: read approved" on public.promoters
  for select to anon, authenticated using (status = 'approved');
create policy "promoters: create own" on public.promoters
  for insert to authenticated with check (profile_id = auth.uid());
create policy "promoters: update own or admin" on public.promoters
  for update to authenticated using (profile_id = auth.uid() or public.is_admin())
  with check (profile_id = auth.uid() or public.is_admin());

-- Venue ↔ promoter links: the venue owner manages them; the promoter sees their own.
create policy "venue_promoters: read" on public.venue_promoters
  for select to authenticated using (
    public.owns_venue(venue_id) or promoter_id = public.my_promoter_id() or public.is_admin()
  );
create policy "venue_promoters: owner adds" on public.venue_promoters
  for insert to authenticated with check (public.owns_venue(venue_id) or public.is_admin());
create policy "venue_promoters: owner updates" on public.venue_promoters
  for update to authenticated using (public.owns_venue(venue_id) or public.is_admin())
  with check (public.owns_venue(venue_id) or public.is_admin());
create policy "venue_promoters: owner or promoter removes" on public.venue_promoters
  for delete to authenticated using (
    public.owns_venue(venue_id) or promoter_id = public.my_promoter_id() or public.is_admin()
  );

-- Events: published nights of approved venues are public; the venue manages its own.
create policy "events: read public" on public.events
  for select to anon, authenticated using (public.event_is_public(id));
create policy "events: read own, staff or admin" on public.events
  for select to authenticated using (
    public.owns_venue(venue_id) or public.works_for_venue(venue_id) or public.is_admin()
  );
create policy "events: venue creates" on public.events
  for insert to authenticated with check (public.owns_venue(venue_id));
create policy "events: venue updates" on public.events
  for update to authenticated using (public.owns_venue(venue_id) or public.is_admin())
  with check (public.owns_venue(venue_id) or public.is_admin());
create policy "events: venue deletes" on public.events
  for delete to authenticated using (public.owns_venue(venue_id) or public.is_admin());

-- Table types follow their night.
create policy "table_types: read public" on public.table_types
  for select to anon, authenticated using (public.event_is_public(event_id));
create policy "table_types: read own, staff or admin" on public.table_types
  for select to authenticated using (
    public.owns_venue(public.venue_of_event(event_id))
    or public.works_for_venue(public.venue_of_event(event_id))
    or public.is_admin()
  );
create policy "table_types: venue creates" on public.table_types
  for insert to authenticated with check (public.owns_venue(public.venue_of_event(event_id)));
create policy "table_types: venue updates" on public.table_types
  for update to authenticated using (public.owns_venue(public.venue_of_event(event_id)))
  with check (public.owns_venue(public.venue_of_event(event_id)));
create policy "table_types: venue deletes" on public.table_types
  for delete to authenticated using (public.owns_venue(public.venue_of_event(event_id)));

-- Booking requests: users create their own; the user, the assigned promoter,
-- the venue owner and admins can read; changes go through the functions above.
create policy "booking_requests: user creates own" on public.booking_requests
  for insert to authenticated with check (user_id = auth.uid());
create policy "booking_requests: read involved" on public.booking_requests
  for select to authenticated using (
    user_id = auth.uid()
    or promoter_id = public.my_promoter_id()
    or public.owns_venue(public.venue_of_event(event_id))
    or public.is_admin()
  );
