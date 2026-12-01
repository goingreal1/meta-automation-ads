-- Settings the campaign builder now sends for each ad set. All are optional: a row without them launches as before.
alter table ad_set_configs add column if not exists custom_audiences jsonb;          -- [{id, name}] Meta custom audiences to include
alter table ad_set_configs add column if not exists excluded_custom_audiences jsonb; -- [{id, name}] Meta custom audiences to exclude
alter table ad_set_configs add column if not exists locales jsonb;                   -- [{key, name}] languages
alter table ad_set_configs add column if not exists conversion_event text;           -- pixel event, e.g. PURCHASE
alter table ad_set_configs add column if not exists attribution text;                -- e.g. click7_view1; null = Meta's own setting
alter table ad_set_configs add column if not exists lifecycle text;                  -- broad | new_customers

-- Campaign settings the builder saves with each ad.
alter table creative_assets add column if not exists special_ad_category text;       -- already on the live database; kept here for new ones
alter table creative_assets add column if not exists budget_sharing boolean;         -- ad set budgets that Meta may share between ad sets
