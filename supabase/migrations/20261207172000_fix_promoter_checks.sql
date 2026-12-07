-- Only the assigned promoter may answer a request. A request without a promoter
-- (for example after the promoter deleted their account) must not be answerable
-- by every user who is not a promoter: compare with = and treat null as "no".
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
  if req.id is null or not coalesce(req.promoter_id = public.my_promoter_id(), false) then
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

create or replace function public.respond_to_inquiry(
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
