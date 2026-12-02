-- Journeys: mark bot visits (kept in the database, hidden on the screen by default).
alter table public.site_sessions
  add column if not exists is_bot boolean not null default false,
  add column if not exists bot_reason text,
  add column if not exists ua text;

create or replace function public.rv_classify_session() returns trigger language plpgsql as $$
declare h json; u text; idle boolean; dc boolean; reason text; ua_bot boolean;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
    u := left(coalesce(h->>'user-agent', ''), 300);
  exception when others then u := null; end;
  if u is not null and u <> '' then new.ua := u; end if;
  ua_bot := coalesce(new.ua, '') ~* '(bot|crawl|spider|slurp|facebookexternalhit|facebot|headless|lighthouse|pagespeed|gtmetrix|python-requests|python-urllib|curl/|wget|httpclient|node-fetch|axios|go-http|scanner|bytespider|ahrefs|semrush|phantomjs|selenium|puppeteer|playwright)';
  idle := coalesce(new.clicks, 0) = 0 and coalesce(new.max_scroll, 0) = 0;
  dc := new.country = 'US' and new.city in ('Dallas','Los Angeles','Portland','Boardman','Ashburn','Council Bluffs','The Dalles','Santa Clara','San Jose','Columbus');
  if ua_bot then reason := 'Known bot browser';
  elsif idle and dc then reason := 'Data centre';
  elsif idle and new.country is null and coalesce(new.duration_s, 0) <= 5 then reason := 'No location and no activity';
  end if;
  new.is_bot := reason is not null;
  new.bot_reason := reason;
  return new;
exception when others then
  return new;
end $$;

drop trigger if exists rv_classify_session_trg on public.site_sessions;
create trigger rv_classify_session_trg before insert or update on public.site_sessions
  for each row execute function public.rv_classify_session();

update public.site_sessions set bot_reason = bot_reason;
create index if not exists site_sessions_company_bot_started on public.site_sessions (company_id, is_bot, started_at desc);
