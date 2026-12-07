-- Permission and booking-flow checks. Runs inside a transaction and rolls back: leaves no data.
-- Every line of the final output should start with a number and 'ok' or a value; any 'FAIL' is a bug.
begin;
create temp table log (n serial, msg text);
grant all on log to authenticated, anon; grant usage on sequence log_n_seq to authenticated, anon;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('00000000-0000-0000-0000-0000000000a1','admin@test.local','{"full_name":"Admin","locale":"it"}','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000b1','club@test.local','{"full_name":"Club"}','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000c1','pr@test.local','{"full_name":"PR"}','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000d1','user@test.local','{"full_name":"User","locale":"en"}','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000e1','minor@test.local','{}','authenticated','authenticated');
insert into log(msg) select 'profiles created: '||count(*)||', locale of user = '||(select locale from public.profiles where id='00000000-0000-0000-0000-0000000000d1') from public.profiles;
update public.profiles set is_admin = true where id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set birth_date='2000-01-01' where id='00000000-0000-0000-0000-0000000000d1';
update public.profiles set birth_date=current_date - interval '16 years' where id='00000000-0000-0000-0000-0000000000e1';

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Club signs up a venue and tries to self-approve
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into public.venues (id, owner_id, name, status) values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000b1','Club Test','approved');
insert into log(msg) select 'venue status after insert asking approved: '||status from public.venues;
do $$ begin
  update public.venues set status='approved';
  insert into log(msg) values ('FAIL: owner self-approved');
exception when others then insert into log(msg) values ('ok owner cannot approve: '||sqlerrm); end $$;
do $$ begin
  update public.profiles set is_admin=true where id=auth.uid();
  insert into log(msg) values ('FAIL: user made self admin');
exception when others then insert into log(msg) values ('ok cannot self-admin: '||sqlerrm); end $$;
insert into public.events (id, venue_id, name, starts_at, ends_at, genres, published)
 values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Reggaeton Saturday', now()+interval '3 days', now()+interval '3 days 6 hours', '{reggaeton}', true);
insert into public.table_types (id, event_id, name, min_guests, max_guests, price_cents, min_spend_cents, quantity) values
 ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Pista',4,8,45000,0,1),
 ('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','VIP',6,12,90000,0,2);
reset role;

-- Promoter signs up
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
insert into public.promoters (id, profile_id, display_name, status) values ('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000c1','PR Test','approved');
insert into log(msg) select 'promoter status: '||status from public.promoters;
reset role;

-- Anonymous visitor before approval
set local role anon;
insert into log(msg) select 'anon sees events before approval: '||count(*) from public.events;
reset role;

-- Admin approves venue and promoter
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update public.venues set status='approved';
update public.promoters set status='approved';
insert into log(msg) select 'admin approved venue: '||status from public.venues;
reset role;

-- Club links the promoter
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into public.venue_promoters (venue_id, promoter_id) values ('10000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001');
reset role;

set local role anon;
insert into log(msg) select 'anon sees events after approval: '||count(*) from public.events;
insert into log(msg) select 'anon sees table types: '||count(*) from public.table_types;
do $$ begin
  perform 1 from public.profiles; insert into log(msg) select 'anon sees profiles: '||count(*) from public.profiles;
exception when others then insert into log(msg) values ('ok anon cannot read profiles: '||sqlerrm); end $$;
reset role;

-- Minor tries to book
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
do $$ begin
  insert into public.booking_requests (user_id, event_id, table_type_id, guests, contact_name, contact_phone)
  values (auth.uid(),'20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',4,'M','1');
  insert into log(msg) values ('FAIL: minor booked');
exception when others then insert into log(msg) values ('ok minor blocked: '||sqlerrm); end $$;
reset role;

-- Adult user books
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
do $$ begin
  insert into public.booking_requests (user_id, event_id, table_type_id, guests, contact_name, contact_phone)
  values (auth.uid(),'20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',20,'U','1');
  insert into log(msg) values ('FAIL: 20 guests on 4-8 table');
exception when others then insert into log(msg) values ('ok guest count checked: '||sqlerrm); end $$;
insert into public.booking_requests (id, user_id, event_id, table_type_id, guests, contact_name, contact_phone, status)
 values ('50000000-0000-0000-0000-000000000001', auth.uid(),'20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',6,'User','600000000','confirmed');
insert into log(msg) select 'booking: status='||status||', promoter assigned='||(promoter_id is not null)||', expires in '||round(extract(epoch from expires_at-now())/3600,2)||'h' from public.booking_requests;
do $$ begin
  update public.booking_requests set status='confirmed';
  insert into log(msg) select 'direct update rows changed (should be 0 confirmed): '||count(*) from public.booking_requests where status='confirmed';
exception when others then insert into log(msg) values ('ok: '||sqlerrm); end $$;
reset role;

-- Promoter confirms
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
insert into log(msg) select 'promoter sees requests: '||count(*) from public.booking_requests;
select public.respond_to_booking('50000000-0000-0000-0000-000000000001','confirm', null, 'Ci vediamo sabato');
insert into log(msg) select 'after confirm: '||status||', tables left='||public.tables_available(table_type_id) from public.booking_requests;
reset role;

-- Another booking for the same (now sold out) table
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
do $$ begin
  insert into public.booking_requests (user_id, event_id, table_type_id, guests, contact_name, contact_phone)
  values (auth.uid(),'20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',5,'U','1');
  insert into log(msg) values ('FAIL: booked sold-out table');
exception when others then insert into log(msg) values ('ok sold out: '||sqlerrm); end $$;
-- Book VIP, promoter proposes alternative... (alternative is the same Pista, sold out) then VIP
insert into public.booking_requests (id, user_id, event_id, table_type_id, guests, contact_name, contact_phone)
 values ('50000000-0000-0000-0000-000000000002', auth.uid(),'20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002',8,'U','1');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select public.respond_to_booking('50000000-0000-0000-0000-000000000002','propose','30000000-0000-0000-0000-000000000002','Stesso tavolo, prezzo diverso');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select public.update_my_booking('50000000-0000-0000-0000-000000000002','accept');
insert into log(msg) select 'alternative accepted: '||status||', VIP left='||public.tables_available('30000000-0000-0000-0000-000000000002') from public.booking_requests where id='50000000-0000-0000-0000-000000000002';
reset role;

-- A stranger (minor account) cannot see others' bookings
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
insert into log(msg) select 'stranger sees bookings: '||count(*) from public.booking_requests;
do $$ begin
  perform public.respond_to_booking('50000000-0000-0000-0000-000000000001','reject');
  insert into log(msg) values ('FAIL stranger responded');
exception when others then insert into log(msg) values ('ok stranger cannot respond: '||sqlerrm); end $$;
reset role;

-- Expiry job
update public.booking_requests set status='pending', expires_at = now() - interval '1 minute' where id='50000000-0000-0000-0000-000000000002';
insert into log(msg) select 'expired by job: '||public.expire_overdue_bookings();

select string_agg(n||'. '||msg, E'\n' order by n) as result from log;
rollback;
