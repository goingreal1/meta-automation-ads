-- Accounts that sign in with the password alone (no emailed code), e.g. a Meta app-review test account.
-- Read only by the send-internal-email function (service role). Add or remove a row to switch it on or off for one account.
create table if not exists public.login_code_exempt (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);
alter table public.login_code_exempt enable row level security;
revoke all on public.login_code_exempt from anon, authenticated;
