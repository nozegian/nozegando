-- Every 5 minutes, mark requests that nobody answered in time as expired.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
select cron.schedule('expire-overdue-requests', '*/5 * * * *', 'select public.expire_overdue_bookings()');
