-- Leaderboard numbers that need no spend: orders placed, confirmed, delivered, returned per media buyer, plus a 14-day orders trend.
-- Security definer so every buyer can see how the others are doing on orders, but it only ever reads the caller's own company and
-- contains no spend (spend stays private to each buyer's own ad accounts, as before).
create or replace function public.rv_leaderboard_facts(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with me as (select company_id from profiles where id = auth.uid()),
  f as (select d.* from daily_facts d join me on d.company_id = me.company_id where d.kind = 'orders'),
  tod as (select (now() at time zone 'Africa/Lagos')::date as d)
  select coalesce(jsonb_agg(jsonb_build_object(
    'media_buyer_id', s.media_buyer_id, 'placed', s.placed, 'confirmed', s.confirmed, 'delivered', s.delivered, 'returned', s.returned, 'trend', s.trend)), '[]'::jsonb)
  from (
    select f.media_buyer_id,
      coalesce(sum(f.placed) filter (where f.day between coalesce(p_from, date '1900-01-01') and coalesce(p_to, date '2999-01-01')), 0) as placed,
      coalesce(sum(f.confirmed) filter (where f.day between coalesce(p_from, date '1900-01-01') and coalesce(p_to, date '2999-01-01')), 0) as confirmed,
      coalesce(sum(f.delivered) filter (where f.day between coalesce(p_from, date '1900-01-01') and coalesce(p_to, date '2999-01-01')), 0) as delivered,
      coalesce(sum(f.returned) filter (where f.day between coalesce(p_from, date '1900-01-01') and coalesce(p_to, date '2999-01-01')), 0) as returned,
      (select jsonb_agg(coalesce((select sum(f2.placed) from f f2 where f2.media_buyer_id is not distinct from f.media_buyer_id and f2.day = g.d::date), 0) order by g.d)
         from generate_series((select d from tod) - 13, (select d from tod), interval '1 day') g(d)) as trend
    from f group by f.media_buyer_id) s
$$;
grant execute on function public.rv_leaderboard_facts(date, date) to authenticated;
