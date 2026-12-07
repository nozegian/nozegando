-- A promoter may only propose an alternative table that is still available.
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
