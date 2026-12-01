-- A campaign can pick another Facebook Page or dataset than the ad account's saved ones. Empty means "use the saved one".
alter table creative_assets add column if not exists ad_page_id text;
alter table creative_assets add column if not exists ad_pixel_id text;
