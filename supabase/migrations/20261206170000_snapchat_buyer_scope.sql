-- Snapchat logins and campaigns follow the same rule as Meta ad accounts: a media buyer sees and uses only what they connected; owners and admins see all.
alter table public.platform_connections add column if not exists media_buyer_id uuid;
alter table public.platform_campaigns add column if not exists media_buyer_id uuid;

drop policy if exists platform_connections_read on public.platform_connections;
create policy platform_connections_read on public.platform_connections
  for select to authenticated
  using (company_id = current_company_id() and (current_user_role() in ('owner', 'admin') or (current_user_role() = 'buyer' and media_buyer_id = current_buyer_id())));

drop policy if exists platform_campaigns_read on public.platform_campaigns;
create policy platform_campaigns_read on public.platform_campaigns
  for select to authenticated
  using (company_id = current_company_id() and (current_user_role() in ('owner', 'admin') or (current_user_role() = 'buyer' and media_buyer_id = current_buyer_id())));
