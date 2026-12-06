-- One daily results table for every ad platform (Meta, Snapchat, TikTok), so Ads Manager, reports, history and auto-pause rules read the same rows.
-- Money is kept in the ad account's own currency (never converted here). One row = one campaign / ad group / ad on one day.
-- Written only by the server (service role); company owners and admins can read their own rows.
create table if not exists public.platform_daily_stats (
  company_id        uuid        not null,
  platform          text        not null check (platform in ('meta', 'snapchat', 'tiktok')),
  ad_account_ref    text        not null,                       -- the platform's own ad account id
  level             text        not null check (level in ('campaign', 'adset', 'ad')),
  object_id         text        not null,                       -- the platform's id for that campaign / ad group / ad
  day               date        not null,                       -- in the ad account's time zone
  object_name       text,
  parent_id         text,                                       -- ad group -> campaign, ad -> ad group
  currency          text,
  spend             numeric     not null default 0,
  impressions       bigint      not null default 0,
  reach             bigint      not null default 0,
  clicks            bigint      not null default 0,             -- all clicks (Snapchat swipes)
  link_clicks       bigint      not null default 0,
  landing_page_views bigint     not null default 0,
  add_to_cart       integer     not null default 0,
  purchases         integer     not null default 0,
  purchase_value    numeric     not null default 0,
  video_views       bigint      not null default 0,
  extra             jsonb       not null default '{}'::jsonb,   -- anything only one platform reports (frequency, video 25/100%, ...)
  media_buyer_id    uuid,
  synced_at         timestamptz not null default now(),
  primary key (company_id, platform, ad_account_ref, level, object_id, day)
);

create index if not exists platform_daily_stats_day_idx on public.platform_daily_stats (company_id, day desc);
create index if not exists platform_daily_stats_obj_idx on public.platform_daily_stats (company_id, platform, object_id, day desc);

alter table public.platform_daily_stats enable row level security;

drop policy if exists platform_daily_stats_read on public.platform_daily_stats;
create policy platform_daily_stats_read on public.platform_daily_stats
  for select to authenticated
  using (
    company_id = current_company_id()
    and (current_user_role() = any (array['owner', 'admin']) or (current_user_role() = 'buyer' and media_buyer_id = current_buyer_id()))
  );

comment on table public.platform_daily_stats is 'Daily results for Meta, Snapchat and TikTok in one shape. Filled by the revora-ads sync; read by Ads Manager and reports.';
