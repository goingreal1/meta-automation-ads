-- Page insights: per-visit block times, taps, video watching and first-screen speed (sent by rv/rec.js).
alter table public.site_sessions
  add column if not exists blocks jsonb,
  add column if not exists taps jsonb,
  add column if not exists video jsonb,
  add column if not exists lcp_ms integer;

create or replace function public.rv_session_extra(p jsonb) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_site uuid := nullif(p->>'site', '')::uuid; v_proj uuid; v_key text := left(p->>'key', 64); v_company uuid;
        v_host text := lower(regexp_replace(coalesce(p->>'host', ''), '^www\.', ''));
begin
  if v_key is null or length(v_key) < 8 then return; end if;
  if pg_column_size(p) > 12000 then return; end if;
  if v_site is not null then
    select company_id into v_company from sites where id = v_site and status = 'published';
  elsif coalesce(p->>'project', '') <> '' then
    select id, company_id into v_proj, v_company from rec_projects
      where public_id = p->>'project' and enabled and (cardinality(domains) = 0 or v_host = any (select lower(regexp_replace(d, '^www\.', '')) from unnest(domains) d));
  end if;
  if v_company is null then return; end if;
  update site_sessions set
    blocks = case when jsonb_typeof(p->'blocks') = 'array' and jsonb_array_length(p->'blocks') <= 40 then p->'blocks' else blocks end,
    taps = case when jsonb_typeof(p->'taps') = 'object' and (select count(*) from jsonb_object_keys(p->'taps')) <= 40 then p->'taps' else taps end,
    video = case when jsonb_typeof(p->'video') = 'object' then p->'video' else video end,
    lcp_ms = coalesce(least(nullif((p->>'lcp')::int, 0), 60000), lcp_ms)
  where company_id = v_company and session_key = v_key and coalesce(site_id, project_id) = coalesce(v_site, v_proj);
exception when others then
  return;
end $$;
grant execute on function public.rv_session_extra(jsonb) to anon, authenticated;
