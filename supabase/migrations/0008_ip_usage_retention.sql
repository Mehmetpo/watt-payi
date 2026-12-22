-- IP addresses are personal data. The rate limiter only ever reads today's
-- counter, so drop rows older than 30 days whenever a new call is counted
-- (no pg_cron needed; the table stays tiny).
create or replace function public.increment_ip_usage(p_ip_address text, p_function_name text)
returns integer
language sql
security definer
set search_path = public
as $$
  delete from public.ip_usage where day < current_date - 30;

  insert into public.ip_usage (ip_address, function_name, day, call_count)
  values (p_ip_address, p_function_name, current_date, 1)
  on conflict (ip_address, function_name, day)
  do update set call_count = ip_usage.call_count + 1
  returning call_count;
$$;

-- create or replace keeps existing grants; repeated so this file stands alone.
revoke execute on function public.increment_ip_usage(text, text) from public, anon, authenticated;
grant execute on function public.increment_ip_usage(text, text) to service_role;
