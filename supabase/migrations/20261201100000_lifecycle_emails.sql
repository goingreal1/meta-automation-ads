-- Lifecycle emails: holidays, onboarding, birthdays. Service-role only tables.
create table if not exists public.email_unsub (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null default gen_random_uuid() unique,
  holiday_optout boolean not null default false,
  onboarding_optout boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.email_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  dedupe_key text not null,
  kind text not null,
  resend_id text,
  sent_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
alter table public.email_unsub enable row level security;
alter table public.email_log enable row level security;
revoke all on public.email_unsub, public.email_log from anon, authenticated;
alter table public.profiles
  add column if not exists birth_day smallint check (birth_day between 1 and 31),
  add column if not exists birth_month smallint check (birth_month between 1 and 12);

-- Daily at 07:00 UTC (08:00 Lagos)
select cron.unschedule('lifecycle-emails-daily') where exists (select 1 from cron.job where jobname='lifecycle-emails-daily');
select cron.schedule('lifecycle-emails-daily', '0 7 * * *', $$select net.http_post(url:='https://oicqtpjjwmgsiluvkmpu.supabase.co/functions/v1/send-company-invite', headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select value from public.app_secrets where key='ads_cron_secret')), body:='{"action":"lifecycle"}'::jsonb, timeout_milliseconds:=120000)$$);
