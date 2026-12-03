-- Integrations hub: outgoing webhooks + API keys + the public API engine (rv_api).
-- No edge function needed: Postgres signs and sends webhooks through pg_net, retries on a 1-minute cron,
-- and the public REST API (api/v1 on Vercel) calls rv_api().

-- ── tables ───────────────────────────────────────────────────────────────────
create table if not exists public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default current_company_id(),
  url text not null,
  secret text not null,
  events text[] not null default '{}',
  description text,
  active boolean not null default true,
  consecutive_failures integer not null default 0,
  disabled_reason text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references public.webhook_endpoints(id) on delete cascade,
  company_id uuid not null,
  event text not null,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','sent','ok','failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  request_id bigint,
  last_status integer,
  last_error text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index if not exists webhook_deliveries_open_idx on public.webhook_deliveries (status, next_attempt_at) where status in ('pending','sent');
create index if not exists webhook_deliveries_endpoint_idx on public.webhook_deliveries (endpoint_id, created_at desc);
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default current_company_id(),
  name text not null,
  prefix text not null,
  key_hash text not null unique,
  last_used_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table if not exists public.api_rate (
  key_id uuid not null,
  bucket timestamptz not null,
  n integer not null default 0,
  primary key (key_id, bucket)
);

-- ── access: members read through column grants, everything else goes through the functions below ──
alter table public.webhook_endpoints enable row level security;
alter table public.webhook_deliveries enable row level security;
alter table public.api_keys enable row level security;
alter table public.api_rate enable row level security;
drop policy if exists webhook_endpoints_admin_read on public.webhook_endpoints;
create policy webhook_endpoints_admin_read on public.webhook_endpoints for select to authenticated using (company_id = current_company_id() and is_company_admin());
drop policy if exists webhook_deliveries_admin_read on public.webhook_deliveries;
create policy webhook_deliveries_admin_read on public.webhook_deliveries for select to authenticated using (company_id = current_company_id() and is_company_admin());
drop policy if exists api_keys_admin_read on public.api_keys;
create policy api_keys_admin_read on public.api_keys for select to authenticated using (company_id = current_company_id() and is_company_admin());
revoke all on public.webhook_endpoints, public.webhook_deliveries, public.api_keys, public.api_rate from anon, authenticated;
grant select (id, company_id, url, events, description, active, consecutive_failures, disabled_reason, created_at) on public.webhook_endpoints to authenticated;
grant select (id, endpoint_id, company_id, event, status, attempts, next_attempt_at, last_status, last_error, created_at, delivered_at) on public.webhook_deliveries to authenticated;
grant select (id, company_id, name, prefix, last_used_at, created_at, revoked_at) on public.api_keys to authenticated;

-- ── webhooks: sending ────────────────────────────────────────────────────────
create or replace function public.rv_webhook_send(p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare d public.webhook_deliveries; ep public.webhook_endpoints; ts bigint; sig text; rid bigint;
begin
  select * into d from webhook_deliveries where id = p_id;
  if not found then return; end if;
  select * into ep from webhook_endpoints where id = d.endpoint_id;
  if not found or not ep.active then
    update webhook_deliveries set status = 'failed', last_error = 'Endpoint is turned off' where id = p_id;
    return;
  end if;
  ts := extract(epoch from now())::bigint;
  sig := encode(hmac(ts::text || '.' || d.payload::text, ep.secret, 'sha256'), 'hex');
  select net.http_post(
    url := ep.url,
    body := d.payload,
    headers := jsonb_build_object('Content-Type', 'application/json', 'User-Agent', 'Revora-Webhooks/1.0',
      'X-Revora-Event', d.event, 'X-Revora-Delivery', d.id::text, 'X-Revora-Signature', 't=' || ts || ',v1=' || sig),
    timeout_milliseconds := 8000) into rid;
  update webhook_deliveries set status = 'sent', attempts = attempts + 1, request_id = rid, sent_at = now(), last_error = null where id = p_id;
end $$;

create or replace function public.rv_webhook_fail(p_id uuid, p_code integer, p_err text) returns void
language plpgsql security definer set search_path = public as $$
declare d public.webhook_deliveries; backoff integer[] := array[60, 300, 1800, 7200, 21600]; fails integer;
begin
  select * into d from webhook_deliveries where id = p_id;
  if not found then return; end if;
  if d.attempts >= 6 then
    update webhook_deliveries set status = 'failed', last_status = p_code, last_error = left(p_err, 300) where id = p_id;
  else
    update webhook_deliveries set status = 'pending', last_status = p_code, last_error = left(p_err, 300),
      next_attempt_at = now() + (backoff[least(d.attempts, 5)] || ' seconds')::interval where id = p_id;
  end if;
  update webhook_endpoints set consecutive_failures = consecutive_failures + 1 where id = d.endpoint_id returning consecutive_failures into fails;
  if fails >= 25 then
    update webhook_endpoints set active = false, disabled_reason = 'Turned off after too many failed deliveries. Check your URL, then turn it back on.' where id = d.endpoint_id;
  end if;
end $$;

create or replace function public.rv_webhook_sweep() returns void
language plpgsql security definer set search_path = public as $$
declare d record; r record;
begin
  for d in select id, endpoint_id, request_id, sent_at from webhook_deliveries where status = 'sent' loop
    select status_code, error_msg, timed_out into r from net._http_response where id = d.request_id;
    if found then
      if r.status_code between 200 and 299 then
        update webhook_deliveries set status = 'ok', last_status = r.status_code, delivered_at = now() where id = d.id;
        update webhook_endpoints set consecutive_failures = 0 where id = d.endpoint_id;
      else
        perform rv_webhook_fail(d.id, r.status_code, coalesce(r.error_msg, case when r.timed_out then 'Timed out' else 'HTTP ' || coalesce(r.status_code::text, '?') end));
      end if;
    elsif d.sent_at < now() - interval '10 minutes' then
      perform rv_webhook_fail(d.id, null, 'No response');
    end if;
  end loop;
  for d in select id from webhook_deliveries where status = 'pending' and next_attempt_at <= now() order by next_attempt_at limit 200 loop
    perform rv_webhook_send(d.id);
  end loop;
  delete from webhook_deliveries where created_at < now() - interval '14 days';
  delete from api_rate where bucket < now() - interval '1 hour';
end $$;

-- Queue an event for every active endpoint of a company that listens for it. Never raises: it runs inside order/lead/payment writes.
create or replace function public.rv_emit(p_company uuid, p_event text, p_data jsonb, p_only uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare e record; did uuid;
begin
  if p_company is null then return; end if;
  for e in select id from webhook_endpoints where company_id = p_company and active
       and ((p_only is null and p_event = any(events)) or id = p_only) loop
    did := gen_random_uuid();
    insert into webhook_deliveries (id, endpoint_id, company_id, event, payload)
    values (did, e.id, p_company, p_event, jsonb_build_object('id', did, 'event', p_event, 'created_at', now(), 'data', p_data));
    perform rv_webhook_send(did);
  end loop;
exception when others then
  null;
end $$;

-- ── webhooks: event sources ──────────────────────────────────────────────────
create or replace function public.rv_api_order(o public.orders) returns jsonb
language plpgsql stable set search_path = public as $$
begin
  return jsonb_build_object(
    'id', o.id, 'status', o.order_status,
    'customer', jsonb_build_object('name', o.customer_name, 'phone', o.customer_phone, 'email', o.customer_email,
      'address', o.customer_address, 'city', o.customer_city, 'state', o.customer_state),
    'product_name', o.product_name, 'quantity', o.quantity, 'order_value_naira', o.order_value_naira,
    'payment_method', o.payment_method, 'created_at', o.ordered_at, 'delivered_at', o.delivered_at,
    'delivery', jsonb_build_object('courier', o.shipbubble_courier, 'status', o.shipbubble_status, 'tracking_url', o.shipbubble_tracking_url));
end $$;

create or replace function public.trg_rv_order_events() returns trigger
language plpgsql security definer set search_path = public as $$
declare ev text;
begin
  if tg_op = 'INSERT' then
    ev := 'order.created';
  elsif new.order_status is distinct from old.order_status then
    ev := case new.order_status when 'valid' then 'order.confirmed' when 'delivered' then 'order.delivered'
                                when 'cancelled' then 'order.cancelled' when 'returned' then 'order.returned' end;
  end if;
  if ev is not null then perform rv_emit(new.company_id, ev, rv_api_order(new)); end if;
  return null;
exception when others then
  return null;
end $$;
drop trigger if exists orders_rv_events on public.orders;
create trigger orders_rv_events after insert or update of order_status on public.orders for each row execute function public.trg_rv_order_events();

create or replace function public.trg_rv_lead_events() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'leads' then
    perform rv_emit(new.company_id, 'lead.created', jsonb_build_object('id', new.id, 'name', new.full_name, 'phone', new.phone, 'email', new.email,
      'source', coalesce(new.form_name, 'Lead form'), 'campaign', new.campaign_name, 'city', new.city, 'state', new.state, 'created_at', new.created_at));
  else
    perform rv_emit(new.company_id, 'lead.created', jsonb_build_object('id', new.id, 'name', new.name, 'phone', new.phone,
      'source', 'Website', 'product_name', new.product_name, 'package', new.package, 'address', new.address, 'city', new.city, 'state', new.state, 'created_at', new.created_at));
  end if;
  return null;
exception when others then
  return null;
end $$;
drop trigger if exists leads_rv_events on public.leads;
create trigger leads_rv_events after insert on public.leads for each row execute function public.trg_rv_lead_events();
drop trigger if exists website_leads_rv_events on public.website_leads;
create trigger website_leads_rv_events after insert on public.website_leads for each row execute function public.trg_rv_lead_events();

create or replace function public.trg_rv_payment_events() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform rv_emit(new.company_id, 'payment.received', jsonb_build_object('id', new.id, 'order_id', new.order_id, 'amount_naira', new.amount_naira,
      'channel', new.channel, 'reference', new.paystack_reference, 'paid_at', coalesce(new.paid_at, now())));
  end if;
  return null;
exception when others then
  return null;
end $$;
drop trigger if exists payments_rv_events on public.payments;
create trigger payments_rv_events after insert or update of status on public.payments for each row execute function public.trg_rv_payment_events();

-- ── webhooks + keys: what the dashboard calls (owner/admin only) ─────────────
create or replace function public.rv_webhook_url_ok(u text) returns boolean
language sql immutable as $$
  select length(u) <= 500
    and u ~* '^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{2,5})?(/.*)?$'
    and u !~* '^https://([0-9.]+|localhost|[^/:]*\.(local|internal|localhost))(:|/|$)'
$$;

create or replace function public.rv_webhook_create(p_url text, p_events text[], p_desc text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare cid uuid := current_company_id(); sec text; nid uuid;
  allowed text[] := array['order.created','order.confirmed','order.delivered','order.cancelled','order.returned','lead.created','payment.received'];
begin
  if cid is null or not is_company_admin() then raise exception 'Only the owner or an admin can do this.'; end if;
  p_url := trim(coalesce(p_url, ''));
  if not rv_webhook_url_ok(p_url) then raise exception 'Enter a public https:// address, for example https://hooks.zapier.com/...'; end if;
  if p_events is null or cardinality(p_events) = 0 or not (p_events <@ allowed) then raise exception 'Pick at least one event to send.'; end if;
  if (select count(*) from webhook_endpoints where company_id = cid) >= 10 then raise exception 'You can have up to 10 webhooks.'; end if;
  sec := 'whsec_' || encode(gen_random_bytes(24), 'hex');
  insert into webhook_endpoints (company_id, url, secret, events, description) values (cid, p_url, sec, p_events, nullif(trim(p_desc), '')) returning id into nid;
  return jsonb_build_object('id', nid, 'secret', sec);
end $$;

create or replace function public.rv_webhook_set(p_id uuid, p_url text default null, p_events text[] default null, p_active boolean default null) returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid := current_company_id();
  allowed text[] := array['order.created','order.confirmed','order.delivered','order.cancelled','order.returned','lead.created','payment.received'];
begin
  if cid is null or not is_company_admin() then raise exception 'Only the owner or an admin can do this.'; end if;
  if p_url is not null and not rv_webhook_url_ok(trim(p_url)) then raise exception 'Enter a public https:// address.'; end if;
  if p_events is not null and (cardinality(p_events) = 0 or not (p_events <@ allowed)) then raise exception 'Pick at least one event to send.'; end if;
  update webhook_endpoints set url = coalesce(trim(p_url), url), events = coalesce(p_events, events), active = coalesce(p_active, active),
    consecutive_failures = case when p_active is true then 0 else consecutive_failures end,
    disabled_reason = case when p_active is true then null else disabled_reason end
  where id = p_id and company_id = cid;
  if not found then raise exception 'Webhook not found.'; end if;
end $$;

create or replace function public.rv_webhook_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if current_company_id() is null or not is_company_admin() then raise exception 'Only the owner or an admin can do this.'; end if;
  delete from webhook_endpoints where id = p_id and company_id = current_company_id();
end $$;

create or replace function public.rv_webhook_rotate(p_id uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare sec text := 'whsec_' || encode(gen_random_bytes(24), 'hex');
begin
  if current_company_id() is null or not is_company_admin() then raise exception 'Only the owner or an admin can do this.'; end if;
  update webhook_endpoints set secret = sec where id = p_id and company_id = current_company_id();
  if not found then raise exception 'Webhook not found.'; end if;
  return sec;
end $$;

create or replace function public.rv_webhook_test(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid := current_company_id();
begin
  if cid is null or not is_company_admin() then raise exception 'Only the owner or an admin can do this.'; end if;
  if not exists (select 1 from webhook_endpoints where id = p_id and company_id = cid) then raise exception 'Webhook not found.'; end if;
  perform rv_emit(cid, 'ping', jsonb_build_object('message', 'This is a test from Revora. Your webhook is connected.'), p_id);
end $$;

create or replace function public.rv_apikey_create(p_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare cid uuid := current_company_id(); k text; nid uuid;
begin
  if cid is null or not is_company_admin() then raise exception 'Only the owner or an admin can do this.'; end if;
  p_name := left(trim(coalesce(p_name, '')), 60);
  if length(p_name) < 2 then raise exception 'Give the key a name, like "Zapier" or "My CRM".'; end if;
  if (select count(*) from api_keys where company_id = cid and revoked_at is null) >= 10 then raise exception 'You can have up to 10 active keys. Revoke one first.'; end if;
  k := 'rvk_' || encode(gen_random_bytes(24), 'hex');
  insert into api_keys (company_id, name, prefix, key_hash) values (cid, p_name, left(k, 12), encode(digest(k, 'sha256'), 'hex')) returning id into nid;
  return jsonb_build_object('id', nid, 'key', k);
end $$;

create or replace function public.rv_apikey_revoke(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if current_company_id() is null or not is_company_admin() then raise exception 'Only the owner or an admin can do this.'; end if;
  update api_keys set revoked_at = now() where id = p_id and company_id = current_company_id() and revoked_at is null;
end $$;

grant execute on function public.rv_webhook_create(text, text[], text), public.rv_webhook_set(uuid, text, text[], boolean), public.rv_webhook_delete(uuid),
  public.rv_webhook_rotate(uuid), public.rv_webhook_test(uuid), public.rv_apikey_create(text), public.rv_apikey_revoke(uuid) to authenticated;
revoke execute on function public.rv_webhook_create(text, text[], text), public.rv_webhook_set(uuid, text, text[], boolean), public.rv_webhook_delete(uuid),
  public.rv_webhook_rotate(uuid), public.rv_webhook_test(uuid), public.rv_apikey_create(text), public.rv_apikey_revoke(uuid) from anon, public;
revoke execute on function public.rv_webhook_send(uuid), public.rv_webhook_fail(uuid, integer, text), public.rv_webhook_sweep(), public.rv_emit(uuid, text, jsonb, uuid) from anon, authenticated, public;

-- ── the public REST API engine (called by api/v1 on Vercel with the anon key; the API key is the credential) ──
create or replace function public.rv_api_resp(p_status integer, p_body jsonb) returns jsonb
language sql immutable as $$ select jsonb_build_object('status', p_status, 'body', p_body) $$;
create or replace function public.rv_api_err(p_status integer, p_code text, p_msg text) returns jsonb
language sql immutable as $$ select jsonb_build_object('status', p_status, 'body', jsonb_build_object('error', jsonb_build_object('code', p_code, 'message', p_msg))) $$;

create or replace function public.rv_api(p_key text, p_method text, p_path text, p_query jsonb default '{}'::jsonb, p_body jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k record; cnt integer; parts text[]; m text := upper(coalesce(p_method, 'GET')); lim integer; o public.orders; rows_ jsonb; nrows integer;
  v_name text; v_phone text; v_prod text; v_val numeric; v_qty integer; v_status text; v_before timestamptz; v_id uuid; l record; pid uuid;
begin
  if p_key is null or p_key !~ '^rvk_[0-9a-f]{48}$' then
    return rv_api_err(401, 'invalid_api_key', 'Send your key as: Authorization: Bearer rvk_...');
  end if;
  select id, company_id into k from api_keys where key_hash = encode(digest(p_key, 'sha256'), 'hex') and revoked_at is null;
  if not found then return rv_api_err(401, 'invalid_api_key', 'This API key is not valid or was revoked.'); end if;
  insert into api_rate (key_id, bucket, n) values (k.id, date_trunc('minute', now()), 1)
    on conflict (key_id, bucket) do update set n = api_rate.n + 1 returning api_rate.n into cnt;
  if cnt > 120 then return rv_api_err(429, 'rate_limited', 'Too many requests. The limit is 120 per minute.'); end if;
  update api_keys set last_used_at = now() where id = k.id and (last_used_at is null or last_used_at < now() - interval '1 minute');
  parts := string_to_array(regexp_replace(coalesce(p_path, ''), '^/+|/+$', '', 'g'), '/');
  lim := least(greatest(coalesce(nullif(p_query->>'limit', '')::integer, 25), 1), 100);

  if m = 'GET' and parts = array['me'] then
    return rv_api_resp(200, jsonb_build_object('company', (select name from companies where id = k.company_id), 'api_version', 'v1'));

  elsif parts[1] = 'orders' then
    if m = 'GET' and cardinality(parts) = 1 then
      v_status := nullif(p_query->>'status', '');
      v_before := nullif(p_query->>'before', '')::timestamptz;
      select coalesce(jsonb_agg(rv_api_order(s.r) order by s.created_at desc), '[]'::jsonb), count(*) into rows_, nrows from (
        select o2 as r, o2.ordered_at as created_at from orders o2 where o2.company_id = k.company_id and (v_status is null or o2.order_status = v_status)
          and (v_before is null or o2.ordered_at < v_before) order by o2.ordered_at desc limit lim + 1) s;
      return rv_api_resp(200, jsonb_build_object('data', (select coalesce(jsonb_agg(e order by i), '[]'::jsonb) from jsonb_array_elements(rows_) with ordinality t(e, i) where i <= lim),
        'has_more', nrows > lim));
    elsif m = 'GET' and cardinality(parts) = 2 then
      begin v_id := parts[2]::uuid; exception when others then return rv_api_err(404, 'not_found', 'Order not found.'); end;
      select * into o from orders where id = v_id and company_id = k.company_id;
      if not found then return rv_api_err(404, 'not_found', 'Order not found.'); end if;
      return rv_api_resp(200, rv_api_order(o));
    elsif m = 'POST' and cardinality(parts) = 1 then
      v_name := nullif(trim(p_body->>'customer_name'), '');
      v_phone := nullif(regexp_replace(coalesce(p_body->>'customer_phone', ''), '[^0-9+]', '', 'g'), '');
      v_prod := nullif(trim(p_body->>'product_name'), '');
      if v_name is null or v_phone is null or length(regexp_replace(v_phone, '\D', '', 'g')) < 10 or v_prod is null then
        return rv_api_err(400, 'missing_fields', 'customer_name, customer_phone (10+ digits) and product_name are required.');
      end if;
      begin v_val := coalesce(nullif(p_body->>'order_value_naira', '')::numeric, 0); v_qty := greatest(coalesce(nullif(p_body->>'quantity', '')::integer, 1), 1);
      exception when others then return rv_api_err(400, 'bad_number', 'order_value_naira and quantity must be numbers.'); end;
      pid := null;
      begin pid := (p_body->>'product_id')::uuid; exception when others then pid := null; end;
      if pid is not null and not exists (select 1 from products where id = pid and company_id = k.company_id) then pid := null; end if;
      begin
        insert into orders (company_id, customer_name, customer_phone, customer_email, customer_address, customer_city, customer_state,
          product_name, product_id, quantity, order_value_naira, payment_method, order_status)
        values (k.company_id, left(v_name, 120), left(v_phone, 25), left(nullif(trim(p_body->>'customer_email'), ''), 120), left(nullif(trim(p_body->>'customer_address'), ''), 300),
          left(nullif(trim(p_body->>'customer_city'), ''), 80), left(nullif(trim(p_body->>'customer_state'), ''), 80),
          left(v_prod, 160), pid, v_qty, v_val, left(nullif(trim(p_body->>'payment_method'), ''), 60), 'pending') returning * into o;
      exception when others then
        return rv_api_err(400, 'order_rejected', left(sqlerrm, 200));
      end;
      return rv_api_resp(201, rv_api_order(o));
    end if;

  elsif parts[1] = 'leads' then
    if m = 'GET' and cardinality(parts) = 1 then
      select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.full_name, 'phone', x.phone, 'email', x.email, 'source', coalesce(x.form_name, 'Lead form'),
        'campaign', x.campaign_name, 'status', x.status, 'created_at', x.created_at) order by x.created_at desc), '[]'::jsonb) into rows_
      from (select * from leads where company_id = k.company_id order by created_at desc limit lim) x;
      return rv_api_resp(200, jsonb_build_object('data', rows_));
    elsif m = 'POST' and cardinality(parts) = 1 then
      v_name := nullif(trim(p_body->>'name'), '');
      v_phone := nullif(regexp_replace(coalesce(p_body->>'phone', ''), '[^0-9+]', '', 'g'), '');
      if v_name is null or (v_phone is null and nullif(trim(p_body->>'email'), '') is null) then
        return rv_api_err(400, 'missing_fields', 'name and one of phone or email are required.');
      end if;
      begin
        insert into leads (lead_id, company_id, full_name, phone, email, form_name, city, state, address, raw_fields, status)
        values ('api_' || replace(gen_random_uuid()::text, '-', ''), k.company_id, left(v_name, 120), left(v_phone, 25), left(nullif(trim(p_body->>'email'), ''), 120),
          coalesce(left(nullif(trim(p_body->>'source'), ''), 80), 'API'), left(nullif(trim(p_body->>'city'), ''), 80), left(nullif(trim(p_body->>'state'), ''), 80),
          left(nullif(trim(p_body->>'address'), ''), 300), case when jsonb_typeof(p_body->'fields') = 'object' then p_body->'fields' else '{}'::jsonb end, 'new')
        returning id, full_name, phone, email, created_at into l;
      exception when others then
        return rv_api_err(400, 'lead_rejected', left(sqlerrm, 200));
      end;
      return rv_api_resp(201, jsonb_build_object('id', l.id, 'name', l.full_name, 'phone', l.phone, 'email', l.email, 'created_at', l.created_at));
    end if;

  elsif parts = array['products'] and m = 'GET' then
    select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.product_name, 'price_naira', x.default_order_value_naira, 'active', x.is_active,
      'stock_on_hand', x.stock_on_hand, 'page_url', x.landing_page_url) order by x.created_at desc), '[]'::jsonb) into rows_
    from (select * from products where company_id = k.company_id order by created_at desc limit lim) x;
    return rv_api_resp(200, jsonb_build_object('data', rows_));
  end if;

  return rv_api_err(404, 'not_found', 'Unknown endpoint. See /developers for the list.');
exception when others then
  return rv_api_err(500, 'server_error', 'Something went wrong on our side.');
end $$;
grant execute on function public.rv_api(text, text, text, jsonb, jsonb) to anon, authenticated;
revoke execute on function public.rv_api_order(public.orders) from anon, authenticated, public;

select cron.unschedule('webhook-sweep') where exists (select 1 from cron.job where jobname = 'webhook-sweep');
select cron.schedule('webhook-sweep', '* * * * *', $$select public.rv_webhook_sweep()$$);
