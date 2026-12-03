-- A shared recap: a frozen copy of the numbers, readable by anyone with the link until it expires. Cash can be left out
-- (the browser removes the money amounts before the copy is sent, so they never reach this table).
create table if not exists public.recap_shares (
  token text primary key,
  company_id uuid not null,
  created_by uuid not null default auth.uid(),
  snapshot jsonb not null,
  hide_cash boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  views integer not null default 0
);
alter table public.recap_shares enable row level security;
drop policy if exists recap_shares_own on public.recap_shares;
create policy recap_shares_own on public.recap_shares for select using (created_by = auth.uid());
drop policy if exists recap_shares_own_del on public.recap_shares;
create policy recap_shares_own_del on public.recap_shares for delete using (created_by = auth.uid());

-- Make a link: size capped, 20 links a day per person, 20-character random token.
create or replace function public.rv_recap_share_create(p_snapshot jsonb, p_hide boolean)
 returns text language plpgsql security definer set search_path to 'public'
as $f$
declare me record; tok text;
begin
  select id, company_id into me from profiles where id = auth.uid();
  if me.id is null or me.company_id is null then raise exception 'not signed in'; end if;
  if pg_column_size(p_snapshot) > 120000 then raise exception 'recap too large'; end if;
  if (select count(*) from recap_shares where created_by = me.id and created_at > now() - interval '1 day') >= 20 then raise exception 'too many links today'; end if;
  tok := substr(replace(gen_random_uuid()::text, '-', ''), 1, 20);
  insert into recap_shares (token, company_id, created_by, snapshot, hide_cash) values (tok, me.company_id, me.id, p_snapshot, coalesce(p_hide, true));
  return tok;
end $f$;
grant execute on function public.rv_recap_share_create(jsonb, boolean) to authenticated;

-- Open a link (anyone). Returns null once expired or unknown, and counts the view.
create or replace function public.rv_recap_share_get(p_token text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $f$
declare r record;
begin
  select * into r from recap_shares where token = p_token and expires_at > now();
  if not found then return null; end if;
  update recap_shares set views = views + 1 where token = p_token;
  return jsonb_build_object('snapshot', r.snapshot, 'hide_cash', r.hide_cash, 'created_at', r.created_at, 'expires_at', r.expires_at);
end $f$;
grant execute on function public.rv_recap_share_get(text) to anon, authenticated;
