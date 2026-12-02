-- The learner only studies campaigns with at least `learn_min_orders` purchases (default 5).
-- Pages and ad pictures from campaigns below the minimum are held (error 'waiting: ...') and released automatically when the campaign gets there.
insert into public.app_secrets (key, value) select 'learn_min_orders', '5' where not exists (select 1 from public.app_secrets where key = 'learn_min_orders');

create or replace function public.learn_min_orders() returns int language sql stable as $$
  select coalesce((select nullif(value, '')::int from public.app_secrets where key = 'learn_min_orders'), 5)
$$;

create or replace function public.learn_norm_url(u text) returns text language plpgsql immutable as $$
declare s text := split_part(trim(coalesce(u, '')), '#', 1); org text; rest text; pth text; q text; kept text[] := '{}'; p text;
begin
  org := lower((regexp_match(s, '^(https?://[^/?#]+)', 'i'))[1]);
  if org is null then return null; end if;
  rest := substr(s, length(org) + 1);
  pth := regexp_replace(split_part(rest, '?', 1), '/+$', '');
  q := split_part(rest, '?', 2);
  if q <> '' then
    foreach p in array string_to_array(q, '&') loop
      if p !~* '^(utm_|fbclid|gclid|ttclid|fb_|ref=|ref$)' then kept := kept || p; end if;
    end loop;
  end if;
  return org || pth || case when coalesce(array_length(kept, 1), 0) > 0 then '?' || array_to_string(kept, '&') else '' end;
end $$;

create or replace view public.learn_eligible_campaigns as
  select campaign_id, ad_account_id, sum(coalesce(purchases, 0))::int as purchases
  from public.learn_anatomy group by campaign_id, ad_account_id
  having sum(coalesce(purchases, 0)) >= public.learn_min_orders();

create or replace view public.learn_eligible_ads as
  select a.ad_id, a.ad_account_id, a.company_id, a.campaign_id, a.landing_url
  from public.learn_anatomy a join public.learn_eligible_campaigns c on c.campaign_id = a.campaign_id and c.ad_account_id = a.ad_account_id;

revoke all on public.learn_eligible_campaigns, public.learn_eligible_ads from anon, authenticated;

create or replace function public.learn_ok_urls() returns setof text language sql stable security definer set search_path to 'public' as $$
  select distinct public.learn_norm_url(landing_url) from public.learn_eligible_ads where landing_url is not null
$$;

create or replace function public.learn_gate() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare ph int; pr int; mh int; mr int; wait text := 'waiting: campaign has fewer orders than the learning minimum';
begin
  update learn_pages lp set error = wait, next_fetch_at = '2100-01-01'
    where lp.fetched_at is null and coalesce(lp.error, '') <> wait and not exists (select 1 from public.learn_ok_urls() u where u = lp.url_norm);
  get diagnostics ph = row_count;
  update learn_pages lp set error = null, next_fetch_at = now()
    where lp.error = wait and exists (select 1 from public.learn_ok_urls() u where u = lp.url_norm);
  get diagnostics pr = row_count;
  update learn_media m set error = wait
    where m.described_at is null and m.error is null and not exists (
      select 1 from learn_ad_media lam join public.learn_eligible_ads ea on ea.ad_id = lam.ad_id and ea.ad_account_id = lam.ad_account_id where lam.media_key = m.media_key);
  get diagnostics mh = row_count;
  update learn_media m set error = null
    where m.error = wait and exists (
      select 1 from learn_ad_media lam join public.learn_eligible_ads ea on ea.ad_id = lam.ad_id and ea.ad_account_id = lam.ad_account_id where lam.media_key = m.media_key);
  get diagnostics mr = row_count;
  return jsonb_build_object('pages_held', ph, 'pages_released', pr, 'media_held', mh, 'media_released', mr, 'min_orders', public.learn_min_orders());
end $$;

create or replace function public.learn_hold_new() returns trigger language plpgsql as $$
begin
  if tg_table_name = 'learn_pages' then
    new.error := 'waiting: campaign has fewer orders than the learning minimum'; new.next_fetch_at := '2100-01-01';
  else
    new.error := 'waiting: campaign has fewer orders than the learning minimum';
  end if;
  return new;
end $$;
drop trigger if exists learn_hold_new_pages on public.learn_pages;
create trigger learn_hold_new_pages before insert on public.learn_pages for each row execute function public.learn_hold_new();
drop trigger if exists learn_hold_new_media on public.learn_media;
create trigger learn_hold_new_media before insert on public.learn_media for each row execute function public.learn_hold_new();

select public.learn_gate();
select cron.unschedule('learn-gate-5min') where exists (select 1 from cron.job where jobname = 'learn-gate-5min');
select cron.schedule('learn-gate-5min', '*/5 * * * *', 'select public.learn_gate()');
