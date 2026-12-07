-- Nozegando: notifications.
--
-- Every change of a request that someone must act on or know about writes a row
-- in `notifications`: the site shows them under the bell. If the push webhook is
-- configured (two Vault secrets, see below), each new notification is also sent
-- to the recipient's phones and browsers through the site's /api/push route.
--
-- Who is notified:
--   new request                         → its promoter, or every admin when unassigned
--   confirmed / rejected / alternative  → the user
--   offered (general request)           → the user
--   expired                             → the user
--   accepted / cancelled by the user    → the promoter, or every admin when unassigned
--
-- Push setup (Supabase dashboard → Project Settings → Vault), both optional:
--   push_webhook_url     https://<site>/api/push
--   push_webhook_secret  the same value as PUSH_WEBHOOK_SECRET on Vercel
-- Without them notifications still appear in the site; nothing is pushed.

create extension if not exists pg_net;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('booking', 'inquiry')),
  -- 'new' for a new request, otherwise the status the request moved to.
  status      text not null,
  -- Where the recipient handles it: their own nights, the promoter panel or the admin panel.
  area        text not null check (area in ('my-nights', 'pr', 'admin')),
  request_id  uuid not null,
  venue_name  text,
  night_name  text,
  night_date  date,
  guests      smallint,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- One row per browser or phone that accepted push notifications.
create table public.push_subscriptions (
  endpoint    text primary key check (endpoint like 'https://%'),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

create policy "notifications: read own" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "push_subscriptions: read own" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());

-- Changes go through the functions below.
grant select on public.notifications, public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.notifications, public.push_subscriptions to service_role;

-- ---------------------------------------------------------------------------
-- Writing notifications
-- ---------------------------------------------------------------------------

-- Adds the notification for the user, or for the staff that handles the request:
-- its promoter, or every admin when nobody is assigned.
create function public.add_request_notification(
  p_kind        text,
  p_status      text,
  p_request_id  uuid,
  p_user_id     uuid,
  p_promoter_id uuid,
  p_to_user     boolean,
  p_venue_name  text,
  p_night_name  text,
  p_night_date  date,
  p_guests      smallint
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_to_user then
    insert into public.notifications
      (user_id, kind, status, area, request_id, venue_name, night_name, night_date, guests)
    values
      (p_user_id, p_kind, p_status, 'my-nights', p_request_id, p_venue_name, p_night_name, p_night_date, p_guests);
  elsif p_promoter_id is not null then
    insert into public.notifications
      (user_id, kind, status, area, request_id, venue_name, night_name, night_date, guests)
    select p.profile_id, p_kind, p_status, 'pr', p_request_id, p_venue_name, p_night_name, p_night_date, p_guests
    from public.promoters p where p.id = p_promoter_id;
  else
    insert into public.notifications
      (user_id, kind, status, area, request_id, venue_name, night_name, night_date, guests)
    select pr.id, p_kind, p_status, 'admin', p_request_id, p_venue_name, p_night_name, p_night_date, p_guests
    from public.profiles pr where pr.is_admin;
  end if;
end;
$$;

create function public.notify_booking_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  change    text;
  to_user   boolean;
  v_name    text;
  n_name    text;
  n_date    date;
begin
  if tg_op = 'INSERT' then
    change := 'new';
    to_user := false;
  elsif new.status is distinct from old.status then
    change := new.status::text;
    if change in ('confirmed', 'rejected', 'alternative_proposed', 'expired') then
      to_user := true;
    elsif change in ('accepted', 'cancelled') then
      to_user := false;
    else
      return null;
    end if;
  else
    return null;
  end if;

  select v.name, e.name, (e.starts_at at time zone 'Europe/Madrid')::date
    into v_name, n_name, n_date
  from public.events e join public.venues v on v.id = e.venue_id
  where e.id = new.event_id;

  perform public.add_request_notification(
    'booking', change, new.id, new.user_id, new.promoter_id, to_user, v_name, n_name, n_date, new.guests);
  return null;
end;
$$;
create trigger booking_requests_notify
  after insert or update of status on public.booking_requests
  for each row execute function public.notify_booking_change();

create function public.notify_inquiry_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  change   text;
  to_user  boolean;
  v_name   text;
begin
  if tg_op = 'INSERT' then
    change := 'new';
    to_user := false;
  elsif new.status is distinct from old.status then
    change := new.status::text;
    if change in ('offered', 'rejected', 'expired') then
      to_user := true;
    elsif change in ('accepted', 'cancelled') then
      to_user := false;
    else
      return null;
    end if;
  else
    return null;
  end if;

  select name into v_name from public.venues where id = new.venue_id;

  perform public.add_request_notification(
    'inquiry', change, new.id, new.user_id, new.promoter_id, to_user, v_name, null, new.night_date, new.guests);
  return null;
end;
$$;
create trigger table_inquiries_notify
  after insert or update of status on public.table_inquiries
  for each row execute function public.notify_inquiry_change();

-- ---------------------------------------------------------------------------
-- Push: hand each new notification to the site, which sends it to the devices
-- ---------------------------------------------------------------------------
create function public.push_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  subs    jsonb;
  url     text;
  secret  text;
  loc     text := 'es';  -- promoters and admins always get Spanish
begin
  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
    into subs
  from public.push_subscriptions s where s.user_id = new.user_id;
  if subs is null then
    return null;
  end if;

  select decrypted_secret into url from vault.decrypted_secrets where name = 'push_webhook_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  if url is null or secret is null then
    return null;
  end if;

  if new.area = 'my-nights' then
    select locale into loc from public.profiles where id = new.user_id;
  end if;

  -- Sent by pg_net after the transaction commits; a failure never blocks the request.
  perform net.http_post(
    url := url,
    body := jsonb_build_object('notification', to_jsonb(new), 'locale', coalesce(loc, 'es'), 'subscriptions', subs),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    timeout_milliseconds := 5000
  );
  return null;
exception when others then
  raise warning 'push_notification failed: %', sqlerrm;
  return null;
end;
$$;
create trigger notifications_push
  after insert on public.notifications
  for each row execute function public.push_notification();

-- ---------------------------------------------------------------------------
-- Functions for the site
-- ---------------------------------------------------------------------------

-- The logged-in user marks all their notifications as read.
create function public.mark_notifications_read() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null;
$$;

-- Saves this browser's push subscription for the logged-in user (a shared device
-- moves to whoever subscribed last). Keeps at most 10 devices per user.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from public.push_subscriptions
  where user_id = auth.uid() and endpoint not in (
    select endpoint from public.push_subscriptions where user_id = auth.uid()
    order by created_at desc limit 10
  );
end;
$$;

create function public.delete_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Called by /api/push for devices that no longer accept pushes (uninstalled app,
-- revoked permission). Needs the webhook secret, so only the site can call it.
create function public.remove_push_subscriptions(endpoints text[], secret text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  expected  text;
  removed   integer;
begin
  select decrypted_secret into expected from vault.decrypted_secrets where name = 'push_webhook_secret';
  if expected is null or secret is distinct from expected then
    raise exception 'Not allowed';
  end if;
  delete from public.push_subscriptions where endpoint = any(endpoints);
  get diagnostics removed = row_count;
  return removed;
end;
$$;

-- Old notifications are deleted after 60 days, every night at 04:00 UTC.
select cron.schedule(
  'delete-old-notifications', '0 4 * * *',
  $$delete from public.notifications where created_at < now() - interval '60 days'$$
);

revoke execute on function public.add_request_notification(text, text, uuid, uuid, uuid, boolean, text, text, date, smallint) from public, anon, authenticated;
revoke execute on function public.notify_booking_change() from public, anon, authenticated;
revoke execute on function public.notify_inquiry_change() from public, anon, authenticated;
revoke execute on function public.push_notification() from public, anon, authenticated;
revoke execute on function public.mark_notifications_read() from public, anon;
revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
revoke execute on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.mark_notifications_read() to authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;
-- The site calls this without a user session; the secret is the check.
grant execute on function public.remove_push_subscriptions(text[], text) to anon, authenticated;
