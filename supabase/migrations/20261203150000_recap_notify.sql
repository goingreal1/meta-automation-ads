-- Recap notification: on the 1st of each month (08:11 Lagos) everyone who has numbers for the month that just ended
-- gets "Your <Month> recap is ready". On 1 January it is the whole year instead ("Your 2026 recap is ready").
-- No numbers in the text (a lock screen is public). Tapping it opens the recap player (?open=recap:month or recap:year).
-- Own push switch: category 'recap'. Same row also shows in the in-app bell.
create or replace function rv_recap_notify(p_today date default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  t date := coalesce(p_today, (now() at time zone 'Africa/Lagos')::date);
  yr boolean := (extract(month from t) = 1 and extract(day from t) = 1);
  d_from date; d_to date; label text; kind text; p record; sent int := 0; has boolean; nid uuid;
begin
  if yr then
    d_from := make_date(extract(year from t)::int - 1, 1, 1); d_to := make_date(extract(year from t)::int - 1, 12, 31);
    label := extract(year from d_from)::int::text; kind := 'year';
  else
    d_from := (date_trunc('month', t) - interval '1 month')::date; d_to := (date_trunc('month', t) - interval '1 day')::date;
    label := to_char(d_from, 'FMMonth'); kind := 'month';
  end if;
  for p in select id, company_id, role, media_buyer_id from profiles where role in ('owner', 'admin', 'buyer') and company_id is not null loop
    select exists (
      select 1 from daily_facts f
       where f.company_id = p.company_id and f.day between d_from and d_to and f.kind in ('spend', 'orders', 'campaign')
         and (f.spend > 0 or f.placed > 0)
         and (p.role <> 'buyer' or f.media_buyer_id = p.media_buyer_id)
    ) into has;
    continue when not has;
    nid := rv_notify(p.company_id, 'recap', 'recap_' || kind,
      '🎬 Your ' || label || ' recap is ready',
      case when yr then 'Your whole year in ads, in a short story. Tap to play it.' else 'Your month in ads, in a short story. Tap to play it.' end,
      '/dashboard_new.html?open=recap:' || kind, 'info', jsonb_build_object('kind', kind, 'from', d_from, 'to', d_to),
      'recap-' || kind || '-' || d_from || '-' || p.id, null, p.id, true);
    if nid is not null then sent := sent + 1; end if;
  end loop;
  return sent;
end $$;
revoke all on function rv_recap_notify(date) from public, anon, authenticated;

-- 07:11 UTC = 08:11 Lagos, day 1 of every month.
select cron.unschedule(jobid) from cron.job where jobname = 'rv-recap-notify';
select cron.schedule('rv-recap-notify', '11 7 1 * *', $cmd$select public.rv_recap_notify()$cmd$);
