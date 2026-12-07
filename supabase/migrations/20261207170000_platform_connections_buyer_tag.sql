-- A buyer sees only the platform connections tagged with their buyer id (live rule platform_connections_read).
-- Connections saved by the revora-ads Lambda carried no tag, so buyers could not see their own TikTok / Snapchat logins.
-- Already applied to the live database (migration platform_connections_buyer_tag); kept here so the repository matches.
alter table public.platform_connections add column if not exists media_buyer_id uuid;

-- 1) tag the connections that already exist from the person who connected them
update public.platform_connections pc
   set media_buyer_id = p.media_buyer_id
  from public.profiles p
 where p.id = pc.connected_by and pc.media_buyer_id is null and p.media_buyer_id is not null;

-- 2) tag every new connection the same way, whatever code saves it
create or replace function public.platform_connections_set_buyer()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.media_buyer_id is null and new.connected_by is not null then
    select media_buyer_id into new.media_buyer_id from public.profiles where id = new.connected_by;
  end if;
  return new;
end $$;

drop trigger if exists platform_connections_set_buyer on public.platform_connections;
create trigger platform_connections_set_buyer before insert on public.platform_connections
  for each row execute function public.platform_connections_set_buyer();
