-- Reports: (1) order rows in daily_facts now also carry the ad each order came from (when the order link was tagged),
-- so delivered orders per ad appear as soon as tagged orders arrive; (2) rv_report() does the sums on the server, so a big
-- account never hits the 1000-row API limit. It runs as the caller, so daily_facts' row rules decide what each person sees
-- (owners and admins everything; a media buyer only their own spend, orders and ads).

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

  insert into daily_facts (company_id, day, kind, dim_key, media_buyer_id, ad_id, state, product, placed, confirmed, delivered, returned, cancelled, placed_value, delivered_value)
  select company_id, (ordered_at at time zone 'Africa/Lagos')::date, 'orders',
         coalesce(media_buyer_id::text, '') || '|' || coalesce(customer_state, '') || '|' || coalesce(product_name, '') || '|' || coalesce(meta_ad_id, ''),
         media_buyer_id, coalesce(meta_ad_id, ''), coalesce(customer_state, ''), coalesce(product_name, ''),
         count(*), count(*) filter (where order_status in ('valid', 'delivered', 'returned')), count(*) filter (where order_status = 'delivered'),
         count(*) filter (where order_status = 'returned'), count(*) filter (where order_status = 'cancelled'),
         coalesce(sum(order_value_naira) filter (where order_status <> 'cancelled'), 0), coalesce(sum(order_value_naira) filter (where order_status = 'delivered'), 0)
  from orders
  where (ordered_at at time zone 'Africa/Lagos')::date between p_from and p_to and company_id is not null
  group by 1, 2, 4, 5, 6, 7, 8;
  get diagnostics k = row_count; n := n + k;
  return n;
end $$;
revoke all on function public.rv_facts_rebuild(date, date) from public, anon, authenticated;
grant execute on function public.rv_facts_rebuild(date, date) to service_role;

create or replace function public.rv_report(p_from date, p_to date) returns jsonb
language sql stable security invoker set search_path to 'public' as $$
  with f as (select * from daily_facts where day between p_from and p_to)
  select jsonb_build_object(
    'totals', (select jsonb_build_object(
        'spend', coalesce(sum(spend), 0), 'impressions', coalesce(sum(impressions), 0), 'clicks', coalesce(sum(clicks), 0),
        'meta_purchases', coalesce(sum(meta_purchases), 0), 'conversations', coalesce(sum(conversations), 0),
        'real_visits', coalesce(sum(real_visits), 0), 'bot_visits', coalesce(sum(bot_visits), 0), 'form_starts', coalesce(sum(form_starts), 0), 'stay_s', coalesce(sum(stay_s), 0),
        'placed', coalesce(sum(placed), 0), 'confirmed', coalesce(sum(confirmed), 0), 'delivered', coalesce(sum(delivered), 0),
        'returned', coalesce(sum(returned), 0), 'cancelled', coalesce(sum(cancelled), 0),
        'placed_value', coalesce(sum(placed_value), 0), 'delivered_value', coalesce(sum(delivered_value), 0)) from f),
    'ads', coalesce((select jsonb_agg(x order by x.spend desc) from (
        select a.ad_id, max(a.label) as label, sum(a.ad_spend) as spend, sum(a.ad_clicks) as clicks, sum(a.ad_purchases) as purchases,
          coalesce((select sum(v.real_visits) from f v where v.kind = 'visits' and v.ad_id = a.ad_id), 0) as real_visits,
          coalesce((select sum(v.form_starts) from f v where v.kind = 'visits' and v.ad_id = a.ad_id), 0) as form_starts,
          coalesce((select sum(o.placed) from f o where o.kind = 'orders' and o.ad_id = a.ad_id), 0) as placed,
          coalesce((select sum(o.delivered) from f o where o.kind = 'orders' and o.ad_id = a.ad_id), 0) as delivered
        from f a where a.kind = 'ad' group by a.ad_id) x), '[]'::jsonb),
    'states', coalesce((select jsonb_agg(x order by x.placed desc) from (
        select state, sum(placed) as placed, sum(confirmed) as confirmed, sum(delivered) as delivered, sum(returned) as returned
        from f where kind = 'orders' and state <> '' group by state) x), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(x order by x.real_visits desc) from (
        select page_id, sum(real_visits) as real_visits, sum(bot_visits) as bot_visits, sum(form_starts) as form_starts, sum(stay_s) as stay_s
        from f where kind = 'visits' group by page_id) x), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(x order by x.day) from (
        select day, sum(spend) as spend, sum(placed) as placed, sum(delivered) as delivered from f group by day) x), '[]'::jsonb)
  )
$$;
grant execute on function public.rv_report(date, date) to authenticated;
select public.rv_facts_rebuild((now() at time zone 'Africa/Lagos')::date - 90, (now() at time zone 'Africa/Lagos')::date);
