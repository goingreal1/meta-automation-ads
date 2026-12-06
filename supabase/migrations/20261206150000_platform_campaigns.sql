-- Ads launched from Revora on platforms beyond Meta (Snapchat now, TikTok later). One row per launch.
-- Written only by the AWS ads Lambda (service role); sellers can read their own company's rows.

create table if not exists public.platform_campaigns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  platform text not null check (platform in ('snapchat', 'tiktok')),
  connection_id uuid references public.platform_connections(id) on delete set null,
  ad_account_id text not null,
  currency text,
  name text not null,
  goal text,                      -- 'traffic' | 'sales' | 'leads'
  daily_budget_micro bigint,      -- in the ad account's own currency, millionths
  landing_url text,
  creative_url text,              -- the picture or video that was sent
  external_campaign_id text,
  external_adsquad_id text,
  external_creative_id text,
  external_ad_id text,
  status text not null default 'created',  -- created | active | paused | failed
  error text,
  created_by uuid,
  created_at timestamptz not null default now()
);

alter table public.platform_campaigns enable row level security;

drop policy if exists platform_campaigns_read on public.platform_campaigns;
create policy platform_campaigns_read on public.platform_campaigns
  for select to authenticated
  using (company_id = current_company_id() and current_user_role() in ('owner', 'admin', 'buyer'));
-- No insert/update/delete policies: only the Lambda (service role) writes.

create index if not exists platform_campaigns_company_idx on public.platform_campaigns (company_id, platform, created_at desc);
