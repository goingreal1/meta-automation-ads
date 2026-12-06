-- TikTok Events API: send each purchase to TikTok from the server (like Snapchat), so TikTok can count it even when the browser pixel is blocked.
-- The AWS ads service decides if an order goes (needs an active TikTok login with a pixel); this trigger only tells it an order was placed or delivered.
alter table public.orders add column if not exists tt_capi_sent_at timestamptz;

create or replace function public.trg_orders_tiktok_event()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $$
declare v_secret text; v_when text;
begin
  if new.site_id is null or new.tt_capi_sent_at is not null then return new; end if;
  if tg_op = 'INSERT' then v_when := 'placed';
  elsif new.order_status = 'delivered' and old.order_status is distinct from 'delivered' then v_when := 'delivered';
  else return new; end if;
  -- Skip the call completely for companies without a TikTok pixel connected.
  if not exists (select 1 from platform_connections c where c.company_id = new.company_id and c.platform = 'tiktok' and c.status = 'active' and c.default_pixel_id is not null) then return new; end if;
  select value into v_secret from app_secrets where key = 'ads_cron_secret';
  if v_secret is null then return new; end if;
  perform net.http_post(
    url := 'https://4en5xkmzt3oqcdchof35xkaarq0qjkql.lambda-url.af-south-1.on.aws/tiktok/event',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-key', v_secret),
    body := jsonb_build_object('order_id', new.id, 'when', v_when),
    timeout_milliseconds := 20000);
  return new;
exception when others then
  return new;
end $$;

drop trigger if exists orders_tiktok_event_ins on public.orders;
create trigger orders_tiktok_event_ins after insert on public.orders for each row execute function public.trg_orders_tiktok_event();
drop trigger if exists orders_tiktok_event_upd on public.orders;
create trigger orders_tiktok_event_upd after update of order_status on public.orders for each row execute function public.trg_orders_tiktok_event();
