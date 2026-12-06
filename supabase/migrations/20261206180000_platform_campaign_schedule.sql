-- Snapchat launches can be scheduled: remember when a campaign starts and ends. Status gains one more value, 'scheduled'
-- (created live on Snapchat with a start time in the future).
alter table public.platform_campaigns
  add column if not exists start_time timestamptz,
  add column if not exists end_time timestamptz;
