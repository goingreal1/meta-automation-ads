-- Ad platforms beyond Meta (Snapchat now, TikTok later): who connected what, and the login tokens.
-- Tokens live in their own table with no policies: only the service role (the AWS ads Lambda) can read or write them.

create table if not exists public.platform_connections (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  platform text not null check (platform in ('snapchat', 'tiktok')),
  external_user_id text not null,
  external_user_name text,
  status text not null default 'active' check (status in ('active', 'revoked', 'error')),
  scopes text,
  ad_accounts jsonb not null default '[]'::jsonb,   -- [{id,name,currency,timezone,org_id,org_name,status}]
  profiles jsonb not null default '[]'::jsonb,      -- Snapchat Public Profiles: [{id,name,org_id}]
  connected_by uuid,
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz,
  last_error text,
  unique (company_id, platform, external_user_id)
);

alter table public.platform_connections enable row level security;

drop policy if exists platform_connections_read on public.platform_connections;
create policy platform_connections_read on public.platform_connections
  for select to authenticated
  using (company_id = current_company_id() and current_user_role() in ('owner', 'admin', 'buyer'));
-- No insert/update/delete policies: only the Lambda (service role) writes.

create table if not exists public.platform_tokens (
  connection_id uuid primary key references public.platform_connections(id) on delete cascade,
  access_token text,
  refresh_token text not null,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.platform_tokens enable row level security;
revoke all on public.platform_tokens from anon, authenticated;

create table if not exists public.platform_oauth_states (
  state text primary key,
  company_id uuid not null,
  user_id uuid not null,
  platform text not null,
  redirect_uri text not null,
  created_at timestamptz not null default now()
);
alter table public.platform_oauth_states enable row level security;
revoke all on public.platform_oauth_states from anon, authenticated;

create index if not exists platform_connections_company_idx on public.platform_connections (company_id, platform);
