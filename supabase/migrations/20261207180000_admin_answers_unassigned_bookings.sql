-- A night of a club with no active promoter can still be booked: the request stays
-- unassigned (promoter_id null) and the admin answers it, as with general requests.
create or replace function public.prepare_booking_request() returns trigger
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
  -- With no promoter available the request stays unassigned and the admin answers it.
  new.promoter_id := chosen;
  new.status := 'pending';
  new.alternative_table_type_id := null;
  new.promoter_message := null;
  new.responded_at := null;
  -- Promoters get 3 hours, or 1 hour when the night starts within 24 hours.
  new.expires_at := now() + case when ev.starts_at < now() + interval '24 hours'
                                 then interval '1 hour' else interval '3 hours' end;
  new.created_at := now();
  return new;
end;
$$;

create or replace function public.respond_to_booking(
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
  if req.id is null
     or not (public.is_admin() or coalesce(req.promoter_id = public.my_promoter_id(), false)) then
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
    if public.tables_available(alternative) <= 0 then
      raise exception 'The alternative table is sold out';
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
