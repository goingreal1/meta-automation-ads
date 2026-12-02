-- One daily facts table. Every report (Reports tab, WhatsApp brief, share link) reads this, so the numbers always match.
-- Four kinds of row, so nothing is ever counted twice when you add them up:
--   spend  : Meta spend per day per media buyer (ad-set roll-up rows of daily_metrics)
--   ad     : per-ad spend/clicks/purchases per day (the per-ad breakdown rows of daily_metrics)
--   visits : real visits, bot visits, form starts and time on page, per day per ad per page (site_sessions)
--   orders : orders placed per day per media buyer, state and product, with how far each got (confirmed, delivered, returned)
-- Orders are counted on the day they were placed, so a recent day can still gain deliveries later.
create table if not exists public.daily_facts (
  company_id uuid not null,
  day date not null,
  kind text not null check (kind in ('spend', 'ad', 'visits', 'orders')),
  dim_key text not null default '',
  media_buyer_id uuid,
  ad_id text not null default '',
  page_id uuid,
  state text not null default '',
  product text not null default '',
  label text,
  spend numeric not null default 0, impressions bigint not null default 0, clicks bigint not null default 0,
  meta_purchases int not null default 0, conversations int not null default 0,
  ad_spend numeric not null default 0, ad_clicks bigint not null default 0, ad_purchases int not null default 0,
  real_visits int not null default 0, bot_visits int not null default 0, form_starts int not null default 0, stay_s bigint not null default 0,
  placed int not null default 0, confirmed int not null default 0, delivered int not null default 0, returned int not null default 0, cancelled int not null default 0,
  placed_value numeric not null default 0, delivered_value numeric not null default 0,
  updated_at timestamptz not null default now(),
  primary key (company_id, day, kind, dim_key)
);
create index if not exists daily_facts_company_day on public.daily_facts (company_id, day desc);
alter table public.daily_facts enable row level security;

-- Owners and admins read everything. A media buyer reads only their own spend and orders, and the ads that run on their own ad accounts.
create or replace function public.rv_facts_visible(p_company uuid, p_kind text, p_buyer uuid, p_ad text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from profiles me where me.id = auth.uid() and me.company_id = p_company and (
    me.role in ('owner', 'admin')
    or (me.media_buyer_id is not null and (
      (p_kind in ('spend', 'orders') and p_buyer = me.media_buyer_id)
      or (p_kind in ('ad', 'visits') and p_ad <> '' and exists (
        select 1 from learn_objects a join ad_accounts ac on ac.id = a.ad_account_id
        where a.level = 'ad' and a.meta_id = p_ad and ac.media_buyer_id = me.media_buyer_id))))))
$$;
drop policy if exists daily_facts_read on public.daily_facts;
create policy daily_facts_read on public.daily_facts for select using (public.rv_facts_visible(company_id, kind, media_buyer_id, ad_id));

-- Rebuilds a date range for every company. Safe to run again and again: it replaces the range.
create or replace function public.rv_facts_rebuild(p_from date, p_to date) returns int
language plpgsql security definer set search_path to 'public' as $$
declare n int := 0; k int;
begin
  delete from daily_facts where day between p_from and p_to;

  insert into daily_facts (company_id, day, kind, dim_key, media_buyer_id, spend, impressions, clicks, meta_purchases, conversations)
  select coalesce(m.company_id, s.company_id), m.metric_date, 'spend', coalesce(s.media_buyer_id::text, ''), s.media_buyer_id,
         sum(m.spend_naira), sum(m.impressions), sum(m.clicks), sum(m.purchases), sum(m.conversations)
  from daily_metrics m join ad_sets s on s.id = m.ad_set_id
  where m.ad_set_ad_id is null and m.metric_date between p_from and p_to and coalesce(m.company_id, s.company_id) is not null
  group by 1, 2, 4, 5;
  get diagnostics k = row_count; n := n + k;

  insert into daily_facts (company_id, day, kind, dim_key, media_buyer_id, ad_id, label, ad_spend, ad_clicks, ad_purchases)
  select coalesce(m.company_id, s.company_id), m.metric_date, 'ad', x.meta_ad_id, s.media_buyer_id, x.meta_ad_id,
         (select min(o.name) from learn_objects o where o.level = 'ad' and o.meta_id = x.meta_ad_id),
         sum(m.spend_naira), sum(m.clicks), sum(m.purchases)
  from daily_metrics m join ad_set_ads x on x.id = m.ad_set_ad_id join ad_sets s on s.id = m.ad_set_id
  where m.metric_date between p_from and p_to and x.meta_ad_id is not null and coalesce(m.company_id, s.company_id) is not null
  group by 1, 2, 4, 5, 6;
  get diagnostics k = row_count; n := n + k;

  insert into daily_facts (company_id, day, kind, dim_key, ad_id, page_id, real_visits, bot_visits, form_starts, stay_s)
  select company_id, (started_at at time zone 'Africa/Lagos')::date, 'visits', coalesce(meta_ad_id, '') || '|' || coalesce(site_id::text, ''), coalesce(meta_ad_id, ''), site_id,
         count(*) filter (where not is_bot), count(*) filter (where is_bot), count(*) filter (where not is_bot and form_started),
         coalesce(sum(duration_s) filter (where not is_bot), 0)
  from site_sessions
  where (started_at at time zone 'Africa/Lagos')::date between p_from and p_to and company_id is not null
  group by 1, 2, 4, 5, 6;
  get diagnostics k = row_count; n := n + k;

  insert into daily_facts (company_id, day, kind, dim_key, media_buyer_id, state, product, placed, confirmed, delivered, returned, cancelled, placed_value, delivered_value)
  select company_id, (ordered_at at time zone 'Africa/Lagos')::date, 'orders',
         coalesce(media_buyer_id::text, '') || '|' || coalesce(customer_state, '') || '|' || coalesce(product_name, ''),
         media_buyer_id, coalesce(customer_state, ''), coalesce(product_name, ''),
         count(*), count(*) filter (where order_status in ('valid', 'delivered', 'returned')), count(*) filter (where order_status = 'delivered'),
         count(*) filter (where order_status = 'returned'), count(*) filter (where order_status = 'cancelled'),
         coalesce(sum(order_value_naira) filter (where order_status <> 'cancelled'), 0), coalesce(sum(order_value_naira) filter (where order_status = 'delivered'), 0)
  from orders
  where (ordered_at at time zone 'Africa/Lagos')::date between p_from and p_to and company_id is not null
  group by 1, 2, 4, 5, 6, 7;
  get diagnostics k = row_count; n := n + k;
  return n;
end $$;
revoke all on function public.rv_facts_rebuild(date, date) from public, anon, authenticated;
grant execute on function public.rv_facts_rebuild(date, date) to service_role;

-- 90 days of history now, then the last three days every hour (late deliveries and fresh spend land within the hour).
select public.rv_facts_rebuild((now() at time zone 'Africa/Lagos')::date - 90, (now() at time zone 'Africa/Lagos')::date);
do $$ begin
  perform cron.unschedule('facts-rebuild-hourly') where exists (select 1 from cron.job where jobname = 'facts-rebuild-hourly');
  perform cron.schedule('facts-rebuild-hourly', '17 * * * *', $c$select public.rv_facts_rebuild((now() at time zone 'Africa/Lagos')::date - 3, (now() at time zone 'Africa/Lagos')::date)$c$);
exception when others then null; end $$;
