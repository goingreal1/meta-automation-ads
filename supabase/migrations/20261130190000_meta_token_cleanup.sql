-- Meta access tokens are not kept once access is removed (matches the "Delete your data" page).
-- 1) Removing the last ad account that uses a Meta connection deletes that connection and its token.
create or replace function public.rv_drop_orphan_meta_token() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.meta_connection_id is not null and not exists (select 1 from public.ad_accounts where meta_connection_id = old.meta_connection_id) then
    delete from public.meta_connections where id = old.meta_connection_id;
  end if;
  return old;
end $$;
drop trigger if exists rv_drop_orphan_meta_token on public.ad_accounts;
create trigger rv_drop_orphan_meta_token after delete on public.ad_accounts for each row execute function public.rv_drop_orphan_meta_token();
-- 2) A connection marked revoked (for example when the person reconnects) no longer keeps its token.
create or replace function public.rv_blank_revoked_token() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'revoked' then new.access_token := ''; end if;
  return new;
end $$;
drop trigger if exists rv_blank_revoked_token on public.meta_connections;
create trigger rv_blank_revoked_token before insert or update on public.meta_connections for each row execute function public.rv_blank_revoked_token();
update public.meta_connections set access_token = '' where status = 'revoked' and access_token <> '';
