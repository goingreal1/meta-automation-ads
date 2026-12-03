-- Campaign rows in daily_facts, straight from Meta's synced insights (learn_daily), so "best campaign" matches Ads Manager.
-- The ad-level rows only cover ads Revora tracks, so they miss part of the purchases and spend.
-- ad_id holds the campaign id and label its name. Totals are unaffected (they use spend / meta_purchases only).
delete from public.daily_facts where kind = 'adset';
alter table public.daily_facts drop constraint daily_facts_kind_check;
alter table public.daily_facts add constraint daily_facts_kind_check check (kind = any (array['spend','ad','campaign','visits','orders']));

-- rv_facts_visible: a media buyer sees 'campaign' rows of their own ad accounts (media_buyer_id is set from ad_accounts).
create or replace function public.rv_facts_visible(p_company uuid, p_kind text, p_buyer uuid, p_ad text)
 returns boolean language sql stable security definer set search_path to 'public'
as $f$
  select exists (select 1 from profiles me where me.id = auth.uid() and me.company_id = p_company and (
    me.role in ('owner', 'admin')
    or (me.media_buyer_id is not null and (
      (p_kind in ('spend', 'orders', 'campaign') and p_buyer = me.media_buyer_id)
      or (p_kind in ('ad', 'visits') and p_ad <> '' and exists (
        select 1 from learn_objects a join ad_accounts ac on ac.id = a.ad_account_id
        where a.level = 'ad' and a.meta_id = p_ad and ac.media_buyer_id = me.media_buyer_id))))))
$f$;

-- rv_facts_rebuild: same as before plus the 'campaign' block (see the function in the database for the full body).
-- rv_report: adds a 'campaigns' list (campaign_id, label, spend, clicks, purchases), best first.
-- Both were applied with this migration; see 20261203100000_daily_facts.sql and 20261203110000_report_rpc.sql for the unchanged parts.

-- rv_recap_extra(p_from, p_to): Meta's page loads (learn_daily.lpv) and link clicks for the period, plus visits_from,
-- the first day Revora recorded a visit. The recap uses it so months before visitor counting began are not understated.
-- Owner/admin: whole company. Media buyer: own ad accounts only. (Applied as migration rv_recap_extra.)

-- rv_best_ads(p_from, p_to): Meta's own per-ad purchases (learn_anatomy, lifetime per ad) for ads that ran in the period.
-- partial = true when the ad was made more than 3 days before the period began or its campaign kept spending after it ended,
-- because then the lifetime numbers include days outside the period. Owner/admin: whole company; media buyer: own ad accounts.
-- (Applied as migration rv_best_ads.)
