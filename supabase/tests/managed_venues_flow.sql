-- Managed listings, promoters loading nights, generic table requests and the chat quota.
-- Runs inside a transaction and rolls back: leaves no data. Any 'FAIL' line is a bug.
begin;
create temp table log (n serial, msg text);
grant all on log to authenticated, anon; grant usage on sequence log_n_seq to authenticated, anon;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('00000000-0000-0000-0000-0000000000a1','admin@test.local','{}','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000c1','pr@test.local','{}','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000c2','pr2@test.local','{}','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d1','user@test.local','{}','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000b1','club@test.local','{}','authenticated','authenticated');
update public.profiles set is_admin = true where id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set birth_date='2000-01-01' where id='00000000-0000-0000-0000-0000000000d1';
insert into public.promoters (id, profile_id, display_name, status) values
 ('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000c1','PR Uno','approved'),
 ('40000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-0000000000c2','PR Due','approved');

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- A normal user cannot create an unowned listing
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
do $$ begin
  insert into public.venues (owner_id, name) values (null, 'Fake');
  insert into log(msg) values ('FAIL: user created an unowned venue');
exception when others then insert into log(msg) values ('ok user cannot create listing: '||sqlerrm); end $$;
reset role;

-- Admin creates two listings (no owner) and links PR Uno to the first
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.venues (id, owner_id, name, district, genres, status) values
 ('10000000-0000-0000-0000-000000000001', null, 'Listing A', 'Centro', '{reggaeton}', 'approved'),
 ('10000000-0000-0000-0000-000000000002', null, 'Listing B', 'Salamanca', '{house}', 'approved');
insert into public.venue_promoters (venue_id, promoter_id) values ('10000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001');
insert into log(msg) select 'admin listings: '||count(*) from public.venues where owner_id is null;
-- Admin can load a night for a listing
insert into public.events (id, venue_id, name, starts_at, ends_at, published)
 values ('20000000-0000-0000-0000-000000000009','10000000-0000-0000-0000-000000000002','Admin night', now()+interval '2 days', now()+interval '2 days 5 hours', false);
insert into log(msg) values ('ok admin created a night on a listing');
reset role;

-- PR Uno loads a night and a table for the listing they work for
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
insert into public.events (id, venue_id, name, starts_at, ends_at, published)
 values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','PR night', now()+interval '2 days', now()+interval '2 days 5 hours', true);
insert into public.table_types (event_id, name, min_guests, max_guests, price_cents, quantity)
 values ('20000000-0000-0000-0000-000000000001','VIP',4,8,30000,2);
insert into log(msg) values ('ok PR loaded a night and a table on their listing');
do $$ begin
  insert into public.events (venue_id, name, starts_at, ends_at)
  values ('10000000-0000-0000-0000-000000000002','Not mine', now()+interval '2 days', now()+interval '2 days 5 hours');
  insert into log(msg) values ('FAIL: PR created a night on a listing they do not work for');
exception when others then insert into log(msg) values ('ok PR blocked on other listing: '||sqlerrm); end $$;
reset role;

-- Once a club claims the listing, the PR can no longer manage its nights
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update public.venues set owner_id='00000000-0000-0000-0000-0000000000b1' where id='10000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
do $$ begin
  insert into public.events (venue_id, name, starts_at, ends_at)
  values ('10000000-0000-0000-0000-000000000001','After claim', now()+interval '2 days', now()+interval '2 days 5 hours');
  insert into log(msg) values ('FAIL: PR created a night on a claimed venue');
exception when others then insert into log(msg) values ('ok PR blocked after claim: '||sqlerrm); end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update public.venues set owner_id=null where id='10000000-0000-0000-0000-000000000001';
reset role;

-- User sends generic requests
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
insert into public.table_inquiries (id, user_id, venue_id, night_date, guests, budget_cents, contact_name, contact_phone, promoter_id, status)
 values ('50000000-0000-0000-0000-000000000001', auth.uid(), '10000000-0000-0000-0000-000000000001', (now() at time zone 'Europe/Madrid')::date + 7, 6, 40000, 'User', '600', '40000000-0000-0000-0000-000000000002', 'accepted');
insert into log(msg) select 'inquiry A: status='||status||' promoter is PR Uno='||(promoter_id='40000000-0000-0000-0000-000000000001')||' deadline 3h='||(expires_at between now()+interval '2 hours 59 minutes' and now()+interval '3 hours 1 minute')
 from public.table_inquiries where id='50000000-0000-0000-0000-000000000001';
insert into public.table_inquiries (id, user_id, venue_id, night_date, guests, contact_name, contact_phone)
 values ('50000000-0000-0000-0000-000000000002', auth.uid(), '10000000-0000-0000-0000-000000000002', (now() at time zone 'Europe/Madrid')::date, 4, 'User', '600');
insert into log(msg) select 'inquiry B tonight: promoter null (admin answers)='||(promoter_id is null)||' deadline 1h='||(expires_at between now()+interval '59 minutes' and now()+interval '61 minutes')
 from public.table_inquiries where id='50000000-0000-0000-0000-000000000002';
do $$ begin
  insert into public.table_inquiries (user_id, venue_id, night_date, guests, contact_name, contact_phone)
  values (auth.uid(), '10000000-0000-0000-0000-000000000001', (now() at time zone 'Europe/Madrid')::date - 1, 4, 'U', '1');
  insert into log(msg) values ('FAIL: inquiry in the past');
exception when others then insert into log(msg) values ('ok past date blocked: '||sqlerrm); end $$;
do $$ begin
  perform public.respond_to_inquiry('50000000-0000-0000-0000-000000000001','offer','free table');
  insert into log(msg) values ('FAIL: user answered own inquiry');
exception when others then insert into log(msg) values ('ok user cannot answer: '||sqlerrm); end $$;
do $$ begin
  update public.table_inquiries set status='accepted';
  insert into log(msg) select 'direct update rows changed (expect error): ?';
exception when others then insert into log(msg) values ('ok no direct update: '||sqlerrm); end $$;
reset role;

-- PR Due (not assigned) cannot see or answer
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
insert into log(msg) select 'PR Due sees inquiries: '||count(*) from public.table_inquiries;
do $$ begin
  perform public.respond_to_inquiry('50000000-0000-0000-0000-000000000001','offer','x');
  insert into log(msg) values ('FAIL: unassigned PR answered');
exception when others then insert into log(msg) values ('ok unassigned PR blocked: '||sqlerrm); end $$;
reset role;

-- PR Uno offers, the user accepts
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
insert into log(msg) select 'PR Uno sees inquiries: '||count(*) from public.table_inquiries;
select public.respond_to_inquiry('50000000-0000-0000-0000-000000000001','offer','Mesa VIP, 2 botellas', 35000);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select public.update_my_inquiry('50000000-0000-0000-0000-000000000001','accept');
insert into log(msg) select 'inquiry A after accept: '||status||' price='||offer_price_cents from public.table_inquiries where id='50000000-0000-0000-0000-000000000001';
reset role;

-- Admin answers the unassigned one
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.respond_to_inquiry('50000000-0000-0000-0000-000000000002','reject','Completo');
insert into log(msg) select 'inquiry B after admin: '||status from public.table_inquiries where id='50000000-0000-0000-0000-000000000002';
reset role;

-- Expiry job
update public.table_inquiries set status='pending', expires_at=now()-interval '1 minute' where id='50000000-0000-0000-0000-000000000002';
insert into log(msg) select 'expired by job: '||public.expire_overdue_bookings();

-- Chat quota: 60 a day
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
do $$ declare ok boolean; i int; begin
  for i in 1..60 loop ok := public.consume_chat_quota(); end loop;
  insert into log(msg) values ('60th message allowed: '||ok);
  insert into log(msg) values ('61st message allowed: '||public.consume_chat_quota());
end $$;
do $$ begin
  perform 1 from public.chat_usage;
  insert into log(msg) select 'user reads chat_usage rows: '||count(*) from public.chat_usage;
exception when others then insert into log(msg) values ('ok chat_usage not readable: '||sqlerrm); end $$;
reset role;
set local role anon;
do $$ begin
  insert into log(msg) values ('anon quota: '||public.consume_chat_quota());
exception when others then insert into log(msg) values ('ok anon cannot use quota: '||sqlerrm); end $$;
reset role;

select string_agg(n||'. '||msg, E'\n' order by n) as result from log;
rollback;
