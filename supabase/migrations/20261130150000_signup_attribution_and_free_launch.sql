alter table public.companies add column if not exists signup_attribution jsonb;
-- Free while we launch: everyone on a trial gets full access with no end date (the plan can be switched back later).
update public.companies set plan = 'comped' where plan = 'trial';
