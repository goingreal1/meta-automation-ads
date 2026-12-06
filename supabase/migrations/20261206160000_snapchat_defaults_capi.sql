-- Snapchat: remember each login's default ad account / profile / pixel (picked automatically on connect), and Conversions API status.
alter table public.platform_connections
  add column if not exists default_ad_account_id text,
  add column if not exists default_profile_id text,
  add column if not exists default_pixel_id text,
  add column if not exists capi_mode text not null default 'attributed' check (capi_mode in ('off', 'attributed', 'all')),
  add column if not exists capi_last_event_at timestamptz,
  add column if not exists capi_last_status text,
  add column if not exists capi_last_error text,
  add column if not exists capi_sent_count integer not null default 0;

-- Snapchat's click id (ScCid in the landing link) and the _scid cookie, saved on the order for matching; and when the purchase was sent.
alter table public.orders
  add column if not exists sc_click_id text,
  add column if not exists sc_cookie text,
  add column if not exists snap_capi_sent_at timestamptz;
