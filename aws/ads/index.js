// revora-ads: one Lambda for every ad platform beyond Meta. Snapchat now; TikTok has its own /tiktok/* routes (connect, refresh, disconnect now; launch and results after TikTok approves the app).
// Called by the dashboard with the logged-in person's Supabase token (Authorization header). Supabase only stores tables here.
// CORS is answered by the Lambda Function URL itself (see ../template.yaml), so this code adds no CORS headers.
//
// Snapchat routes (all POST, JSON):
//   /snap/start       {}                           -> { url }   the Snapchat login address to send the person to
//   /snap/callback    { code, state }              -> { connection }   finishes the login, saves tokens, lists ad accounts
//   /snap/refresh     { connection_id }            -> { connection }   re-reads ad accounts and Public Profiles
//   /snap/disconnect  { connection_id }            -> { ok }
//   /snap/inspect     { connection_id }            -> { accounts: [...] }   read-only health check: what Snapchat lets Revora use per ad account
//   /snap/launch      { connection_id, ad_account_id, profile_id, name, media_url, headline, url, daily_budget, ... } -> { ok, ids }
//                     builds media, creative, campaign, ad squad and ad on Snapchat, in the ad account's own currency.
//                     dry_run:true checks everything (including every picture or video) and returns the approval card, creating nothing.
//                     paused:false starts it (the default for the dashboard and AI apps); start_time in the future schedules it.
//   /snap/preview     same as launch with dry_run:true, always (the AI apps' step 1)
//   /auth/handoff     {}                           -> { token_hash }   one-time sign-in code so Ads Manager (ads-manager.revoracrm.app) opens already signed in
//   /snap/manager     { connection_id, ad_account_id, range } -> { campaigns, adsets, ads, daily }   every campaign, ad squad and ad in the ad account, Meta-shaped numbers (Ads Manager)
//   /snap/status      { connection_id, ad_account_id, level, object_id, status } -> { ok }   switch a campaign, ad squad (ad set) or ad on or off
//   /tiktok/start | /tiktok/callback { auth_code, state } | /tiktok/refresh | /tiktok/disconnect   same shape as the Snapchat connect routes
//   /tiktok/inspect   { connection_id }            -> read-only check of what TikTok lets Revora use per ad account (build machine only)
//   /snap/stats       { range, campaign_id? }      -> { campaigns: [...], totals }   spend, reach and results from Snapchat, per campaign made in Revora
//
// Secrets (Lambda environment, set by CloudFormation from GitHub secrets): SNAPCHAT_CLIENT_ID, SNAPCHAT_CLIENT_SECRET, SUPABASE_SERVICE_ROLE_KEY.
const crypto = require("crypto");

const SUPA = process.env.SUPABASE_URL || "https://oicqtpjjwmgsiluvkmpu.supabase.co";
const ANON = process.env.SUPABASE_ANON_KEY || "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const SNAP_ID = process.env.SNAPCHAT_CLIENT_ID || "";
const SNAP_SECRET = process.env.SNAPCHAT_CLIENT_SECRET || "";
// The one address registered on the Snap app. The login page returns the person here.
const SNAP_REDIRECT = process.env.SNAP_REDIRECT_URI || "https://dash.revoracrm.app/oauth/snap";
const SNAP_SCOPES = "snapchat-marketing-api snapchat-profile-api snapchat-offline-conversions-api";
const SNAP_AUTH = "https://accounts.snapchat.com/login/oauth2";
const ADS_API = "https://adsapi.snapchat.com/v1";
const BIZ_API = "https://businessapi.snapchat.com/v1";
const ALLOWED_ROLES = ["owner", "admin", "buyer"];

// ---- TikTok (Business API v1.3) ----
// The same pattern as Snapchat: /tiktok/start sends the person to TikTok, TikTok returns them to the registered address
// (revoracrm.app/v1/tiktok-oauth-callback, a small page that posts the code here), /tiktok/callback saves the login.
// TikTok access tokens do not expire and have no refresh token (they stop working only if the advertiser revokes Revora).
// Secrets: TIKTOK_APP_ID, TIKTOK_APP_SECRET (Lambda environment, from GitHub secrets). Switched off until both are set.
const TT_ID = process.env.TIKTOK_APP_ID || "";
const TT_SECRET = process.env.TIKTOK_APP_SECRET || "";
// The one address registered on the TikTok app. It must match exactly.
const TT_REDIRECT = process.env.TIKTOK_REDIRECT_URI || "https://revoracrm.app/v1/tiktok-oauth-callback";
const TT_AUTH = "https://business-api.tiktok.com/portal/auth";
const TT_API = "https://business-api.tiktok.com/open_api/v1.3";

// One call to TikTok. TikTok answers HTTP 200 with { code, message, data }; code 0 means success.
// A failed refresh only switches the connection off when the platform says the login itself is no good (revoked, expired, no token).
// A busy moment, a timeout or a rate limit must not: it used to hide the whole TikTok or Snapchat login from Ads Manager until someone pressed Refresh.
function loginLost(e) {
  const m = String((e && e.message) || e || "");
  return /\b4010[0-5]\b|\b40001\b|access.?token|expired|revoked|invalid.?(grant|token)|unauthori[sz]ed|no saved login|\b401\b/i.test(m) && !/rate|too many|frequen|timeout|timed out|busy|\b5\d\d\b/i.test(m);
}
// What TikTok itself calls each state, so Ads Manager can say the same words (TikTok's own Ads Manager shows "Not delivered" and "Under review").
// Raw values come from the API's operation_status and secondary_status. A campaign has no delivery of its own: like TikTok, it is "Not delivered" while none of its ad groups is.
function ttShown(level, op, sec, opts = {}) {
  const t = String(sec || ""), on = op === "ENABLE", when = opts.start ? new Date(opts.start).toLocaleString("en-GB", { timeZone: opts.tz || "UTC", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  const mk = (text, tone, why) => ({ text, tone, why: why || "" });
  if (!on || /_DISABLE$/.test(t) && !/CAMPAIGN_DISABLE|ADGROUP_DISABLE/.test(t)) return mk("Off", "mut", "");
  if (/CAMPAIGN_DISABLE/.test(t)) return mk("Off", "mut", "The campaign is off");
  if (/ADGROUP_DISABLE/.test(t)) return mk("Off", "mut", "The ad group is off");
  if (/DELETE/.test(t)) return mk("Deleted", "mut", "");
  if (/AUDIT_DENY/.test(t)) return /PARTIAL/.test(t) ? mk("Partly approved", "warn", "Some ads were not approved") : mk("Not approved", "bad", /ADGROUP/.test(t) ? "The ad group was not approved" : "Open it in TikTok to see why");
  if (/TIME_DONE/.test(t)) return mk("Completed", "mut", "Its end date has passed");
  if (/BUDGET_EXCEED|CAMPAIGN_EXCEED/.test(t)) return level === "ad" ? mk("Not delivered", "warn", "Budget reached") : mk("Not delivered", "warn", "Daily budget reached");
  if (/BALANCE_EXCEED/.test(t)) return mk("Not delivered", "warn", "Out of balance");
  if (/AUDIT/.test(t)) return level === "ad" ? mk("Under review", "warn", "TikTok is checking it") : mk("Not delivered", "warn", "Under review" + (when ? " · set to start " + when : ""));
  if (/NOT_START/.test(t)) return level === "ad" ? mk("Not started", "blue", when ? "Starts " + when : "") : mk("Not delivered", "blue", when ? "Scheduled · starts " + when : "Scheduled");
  if (/DELIVERY_OK|_ENABLE$/.test(t)) return mk("Active", "ok", "");
  return mk(t ? t.replace(/^(ADGROUP|CAMPAIGN|AD)_STATUS_/, "").toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "Active", /ENABLE|OK/.test(t) ? "ok" : "warn", "");
}

// A campaign is "Active" only while one of its ad groups is delivering; otherwise TikTok says "Not delivered" and gives the ad group's reason.
function ttCampShown(k, groupRows) {
  const base = ttShown("campaign", k.operation_status, k.secondary_status);
  if (base.text !== "Active") return base;
  const kids = groupRows.filter((g) => g.campaign_id === String(k.campaign_id) && g.status === "ACTIVE");
  if (!kids.length) return { text: "Not delivered", tone: "warn", why: "No ad group is on" };
  if (kids.some((g) => g.shown && g.shown.text === "Active")) return base;
  return { text: "Not delivered", tone: "warn", why: (kids[0].shown && kids[0].shown.why) || "Its ad groups are not delivering yet" };
}
async function ttCall(method, path, token, { query, body } = {}) {
  const url = new URL(TT_API + path);
  for (const [k, v] of Object.entries(query || {})) url.searchParams.set(k, typeof v === "string" ? v : JSON.stringify(v));
  const r = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { "Access-Token": token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.code !== 0) throw new Error(`TikTok ${j.code ?? r.status} (${path}): ${j.message || "request failed"}`.slice(0, 250));
  return j.data || {};
}

// The saved login for a TikTok connection. There is nothing to refresh.
async function ttTokenFor(connectionId) {
  const t = (await rest(`platform_tokens?connection_id=eq.${connectionId}&select=access_token&limit=1`))[0];
  if (!t?.access_token) throw new Error("This TikTok connection has no saved login. Connect again.");
  return t.access_token;
}

// The ad accounts (advertisers) the person approved for Revora, with currency and time zone.
async function ttReadAccounts(token) {
  // TikTok reads the login from the Access-Token header on most calls and from the address on this one: send it both ways.
  const list = (await ttCall("GET", "/oauth2/advertiser/get/", token, { query: { app_id: TT_ID, secret: TT_SECRET, access_token: token } })).list || [];
  const ids = list.map((x) => String(x.advertiser_id)).filter(Boolean);
  if (!ids.length) return [];
  const info = (await ttCall("GET", "/advertiser/info/", token, { query: { advertiser_ids: ids.slice(0, 100), fields: ["advertiser_id", "name", "currency", "timezone", "status", "company", "owner_bc_id"] } })).list || [];
  const byId = new Map(info.map((a) => [String(a.advertiser_id), a]));
  return ids.map((id) => {
    const a = byId.get(id) || {}, named = list.find((x) => String(x.advertiser_id) === id) || {};
    const st = String(a.status || "");
    return { id, name: a.name || named.advertiser_name || id, currency: a.currency || null, timezone: a.timezone || null, status: st === "STATUS_ENABLE" ? "ACTIVE" : st.replace(/^STATUS_/, "") || null, org_name: a.company || null, org_id: a.owner_bc_id ? String(a.owner_bc_id) : null };
  });
}

// What each ad account needs before an ad can run: its pixels, the TikTok profiles (identities) ads run as, and the balance. Every lookup is
// separate, so one missing permission leaves that part empty and the rest still saves.
async function ttEnrich(token, accounts) {
  const profiles = [], seen = new Set();
  for (const a of accounts) {
    try {
      const px = (await ttCall("GET", "/pixel/list/", token, { query: { advertiser_id: a.id, page_size: 20 } })).pixels || [];
      a.pixels = px.map((x) => ({ id: String(x.pixel_id), name: x.pixel_name || String(x.pixel_id), code: x.pixel_code || null, active: x.activity_status !== "NO_RECENT_ACTIVITY", owned: !!(x.asset_ownership && x.asset_ownership.ownership_status) }));
    } catch (e) { a.pixels = a.pixels || []; (a.read_errors = a.read_errors || {}).pixels = String(e.message || e).slice(0, 160); }
    try {
      const ids = (await ttCall("GET", "/identity/get/", token, { query: { advertiser_id: a.id, page_size: 20 } })).identity_list || [];
      for (const x of ids) {
        if (x.available_status && x.available_status !== "AVAILABLE") continue;
        const key = a.id + ":" + x.identity_id; if (seen.has(key)) continue; seen.add(key);
        profiles.push({ id: String(x.identity_id), name: x.display_name || x.username || String(x.identity_id), username: x.username || null, image: x.profile_image || null, type: x.identity_type || null, org_id: a.id, bc_id: x.identity_authorized_bc_id ? String(x.identity_authorized_bc_id) : null });
      }
    } catch (_) { /* no profile read: ads cannot launch until one shows up */ }
    try {
      const q = a.org_id ? { bc_id: a.org_id, advertiser_ids: [a.id] } : { advertiser_ids: [a.id] };
      const row = ((await ttCall("GET", "/advertiser/balance/get/", token, { query: q })).advertiser_account_list || []).find((r) => String(r.advertiser_id) === a.id);
      if (row) a.balance = { available: Number(row.account_balance ?? 0), cash: Number(row.cash_balance ?? 0), frozen: Number(row.frozen_balance ?? 0), grant: Number(row.grant_balance ?? 0), first_recharge_time: row.first_recharge_time || null, latest_recharge_time: row.latest_recharge_time || null, approval: row.advertiser_status || null, read_at: new Date().toISOString() };
    } catch (e) { (a.read_errors = a.read_errors || {}).balance = String(e.message || e).slice(0, 160); }
    // How this account pays: TikTok does not name the payment method in the API, so Revora reads the facts that show it. An account that has spent
    // without ever holding a prepaid balance is on card (postpaid) billing. The balance never blocks ads: card accounts normally sit at zero.
    try {
      const d = await ttCall("GET", "/report/integrated/get/", token, { query: { advertiser_id: a.id, report_type: "BASIC", data_level: "AUCTION_ADVERTISER", dimensions: ["advertiser_id"], metrics: ["spend"], query_lifetime: true } });
      a.spent_lifetime = Math.round((Number((((d.list || [])[0] || {}).metrics || {}).spend) || 0) * 100) / 100;
    } catch (e) { (a.read_errors = a.read_errors || {}).spend = String(e.message || e).slice(0, 160); }
  }
  return profiles;
}

// Pick the account, profile and pixel to use when none is chosen: an active account that has a pixel and a profile comes first.
function ttDefaults(conn, accounts, profiles) {
  const score = (a) => (a.status === "ACTIVE" ? 4 : 0) + ((a.pixels || []).length ? 2 : 0) + (profiles.some((p) => p.org_id === a.id) ? 1 : 0);
  const acct = accounts.find((a) => a.id === conn?.default_ad_account_id) || [...accounts].sort((x, y) => score(y) - score(x))[0] || null;
  if (!acct) return { default_ad_account_id: null, default_profile_id: null, default_pixel_id: null };
  const profile = profiles.find((p) => p.id === conn?.default_profile_id && p.org_id === acct.id) || profiles.find((p) => p.org_id === acct.id) || null;
  const pixel = (acct.pixels || []).find((x) => x.id === conn?.default_pixel_id) || (acct.pixels || [])[0] || null;
  return { default_ad_account_id: acct.id, default_profile_id: profile ? profile.id : null, default_pixel_id: pixel ? pixel.id : null };
}

async function ttSaveConnection(who, tokenJson) {
  const token = tokenJson.access_token;
  let me = {}; try { me = await ttCall("GET", "/user/info/", token); } catch (_) { /* scope not granted: fall back to the first ad account below */ }
  const adAccounts = await ttReadAccounts(token);
  const profiles = await ttEnrich(token, adAccounts);
  const row = {
    company_id: who.companyId, platform: "tiktok", external_user_id: String(me.core_user_id || me.email || (adAccounts[0] && "adv-" + adAccounts[0].id) || "unknown"),
    external_user_name: me.display_name || me.email || (adAccounts[0] && adAccounts[0].name) || null, status: "active",
    scopes: Array.isArray(tokenJson.scope) ? tokenJson.scope.join(",") : String(tokenJson.scope || ""), ad_accounts: adAccounts, profiles, connected_by: who.userId,
    last_synced_at: new Date().toISOString(), last_error: null,
  };
  let saved = (await rest("platform_connections?on_conflict=company_id,platform,external_user_id", { method: "POST", body: row, prefer: "resolution=merge-duplicates,return=representation" }))[0];
  saved = (await rest(`platform_connections?id=eq.${saved.id}`, { method: "PATCH", prefer: "return=representation", body: ttDefaults(saved, adAccounts, profiles) }))[0] || saved;
  await rest("platform_tokens?on_conflict=connection_id", {
    method: "POST", prefer: "resolution=merge-duplicates",
    body: { connection_id: saved.id, access_token: token, refresh_token: "", expires_at: null, updated_at: new Date().toISOString() },
  });
  return saved;
}

// Server-to-server calls (the order functions) prove themselves with the platform's own shared secret, kept in app_secrets (same one the cron jobs use).
let serverKey = { v: "", at: 0 };
async function serverKeyOk(given) {
  if (!given) return false;
  if (!serverKey.v || Date.now() - serverKey.at > 300000) {
    try { serverKey = { v: String((await rest("app_secrets?key=eq.ads_cron_secret&select=value&limit=1"))[0]?.value || ""), at: Date.now() }; } catch (_) { return false; }
  }
  return serverKey.v.length > 0 && given.length === serverKey.v.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(serverKey.v));
}

const reply = (statusCode, obj) => ({ statusCode, headers: { "content-type": "application/json" }, body: JSON.stringify(obj) });

// ---- Supabase (service role) ----
async function rest(path, { method = "GET", body, prefer } = {}) {
  const r = await fetch(`${SUPA}/rest/v1/${path}`, {
    method,
    // New-style secret keys (sb_secret_...) go in the apikey header only. Older service keys are JWTs and also go in Authorization.
    headers: { apikey: SERVICE, ...(SERVICE.startsWith("eyJ") ? { Authorization: `Bearer ${SERVICE}` } : {}), "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  if (!r.ok) throw new Error(`database ${r.status}: ${typeof data === "string" ? data : JSON.stringify(data)}`.slice(0, 300));
  return data;
}

// Who is calling? Checks the Supabase login, then the person's company and role.
async function caller(event) {
  const auth = event.headers?.authorization || event.headers?.Authorization || "";
  if (!/^Bearer\s+\S+/i.test(auth)) return null;
  const u = await fetch(`${SUPA}/auth/v1/user`, { headers: { apikey: ANON || SERVICE, Authorization: auth } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!u?.id) return null;
  const p = (await rest(`profiles?id=eq.${u.id}&select=company_id,role&limit=1`))[0];
  if (!p?.company_id || !ALLOWED_ROLES.includes(p.role)) return null;
  return { userId: u.id, companyId: p.company_id, role: p.role };
}

// Just the signed-in person (no company or role needed).
async function signedInUser(event) {
  const auth = event.headers?.authorization || event.headers?.Authorization || "";
  if (!/^Bearer\s+\S+/i.test(auth)) return null;
  const u = await fetch(`${SUPA}/auth/v1/user`, { headers: { apikey: ANON || SERVICE, Authorization: auth } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return u?.id && u?.email ? { userId: u.id, email: u.email } : null;
}

// ---- Snapchat ----
async function snapToken(form) {
  const r = await fetch(`${SNAP_AUTH}/access_token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: SNAP_ID, client_secret: SNAP_SECRET, ...form }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`Snapchat login failed (${r.status}): ${j.error_description || j.error || "no token"}`);
  return j;
}

// A working access token for a saved connection (they last 60 minutes; the refresh token does not expire).
async function accessTokenFor(connectionId) {
  const t = (await rest(`platform_tokens?connection_id=eq.${connectionId}&select=*&limit=1`))[0];
  if (!t) throw new Error("This Snapchat connection has no saved login. Connect again.");
  if (t.access_token && t.expires_at && new Date(t.expires_at).getTime() - Date.now() > 120000) return t.access_token;
  const j = await snapToken({ grant_type: "refresh_token", refresh_token: t.refresh_token });
  await rest(`platform_tokens?connection_id=eq.${connectionId}`, {
    method: "PATCH",
    body: { access_token: j.access_token, refresh_token: j.refresh_token || t.refresh_token, expires_at: new Date(Date.now() + (j.expires_in || 3600) * 1000).toISOString(), updated_at: new Date().toISOString() },
  });
  return j.access_token;
}

async function snapGet(url, token) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Snapchat ${r.status}: ${j?.error_code || j?.display_message || j?.debug_message || "request failed"}`.slice(0, 250));
  return j;
}

// Ad accounts (with currency, which Snap fixes per account) and Public Profiles (every Snap ad needs one).
// What is missing before this ad account can run ads, in words the seller can act on. Never blocks anything: the dashboard and AI apps just tell the person.
function billingCheck(a, funding, orgAddressMissing, pixels) {
  const issues = [];
  const own = Array.isArray(a.funding_source_ids) ? a.funding_source_ids : [];
  const activeOrg = (funding || []).filter((f) => String(f.status || "").toUpperCase() === "ACTIVE");
  if (funding !== null) {
    if (!own.length && !activeOrg.length) issues.push({ code: "no_payment", text: "No payment method yet. In Snap Ads Manager open Billing and add a card or a prepaid balance." });
    else if (!own.length) issues.push({ code: "payment_not_attached", text: "Your organization has a payment method, but it is not attached to this ad account. In Snap Ads Manager, Billing, choose it for this ad account." });
    else if (funding.length && !funding.some((f) => own.includes(f.id) && String(f.status || "").toUpperCase() === "ACTIVE")) issues.push({ code: "payment_inactive", text: "The payment method on this ad account is not active. Check Billing in Snap Ads Manager." });
  }
  if (orgAddressMissing === true) issues.push({ code: "no_address", text: "Snapchat needs your business address. In Snap Ads Manager open Business Details and fill in the address and postal code." });
  if (a.status && String(a.status).toUpperCase() !== "ACTIVE") issues.push({ code: "account_" + String(a.status).toLowerCase(), text: `This ad account shows as ${String(a.status).toUpperCase()} on Snapchat. Finish its setup in Snap Ads Manager (billing details and business address are the usual reasons).` });
  if (!(pixels || []).length) issues.push({ code: "no_pixel", text: "No Snap Pixel yet. Create one in Snap Ads Manager (needed for Sales and Leads goals and to track website orders)." });
  return { ok: !issues.some((i) => i.code !== "no_pixel"), billing_type: a.billing_type || null, payment_methods: funding === null ? null : funding.filter((f) => own.includes(f.id) || !own.length).map((f) => ({ type: f.type, status: f.status })), checked_at: new Date().toISOString(), issues };
}

async function readAccounts(token) {
  const o = await snapGet(`${ADS_API}/me/organizations?with_ad_accounts=true`, token);
  const adAccounts = [], profiles = [];
  for (const item of o.organizations || []) {
    const org = item.organization || {};
    // Billing: the organization's funding sources (payment methods / prepaid balances) and whether its business details are filled in.
    let funding = null;
    try { funding = ((await snapGet(`${ADS_API}/organizations/${org.id}/fundingsources`, token)).fundingsources || []).map((x) => x.fundingsource || x).filter((x) => x.id).map((x) => ({ id: x.id, type: x.type || null, status: x.status || null, currency: x.currency || null })); } catch (_) { /* scope or role does not allow reading funding: left unknown */ }
    const orgAddressMissing = org.address_line_1 !== undefined || org.postal_code !== undefined ? !(org.address_line_1 && org.postal_code) : null;
    for (const a of org.ad_accounts || []) {
      let pixels = [];
      try { pixels = ((await snapGet(`${ADS_API}/adaccounts/${a.id}/pixels`, token)).pixels || []).map((x) => ({ id: x.pixel?.id, name: x.pixel?.name })).filter((x) => x.id); } catch (_) { /* no pixel scope or none created */ }
      const billing = billingCheck(a, funding, orgAddressMissing, pixels);
      adAccounts.push({ id: a.id, name: a.name, currency: a.currency, timezone: a.timezone, status: a.status, type: a.type, org_id: org.id, org_name: org.name, roles: a.roles || [], pixels, billing });
    }
    try {
      let url = `${BIZ_API}/organizations/${org.id}/public_profiles?limit=50`;
      for (let page = 0; url && page < 5; page++) {
        const pj = await snapGet(url, token);
        for (const x of pj.public_profiles || []) {
          const p = x.public_profile; if (p?.id) profiles.push({ id: p.id, name: p.display_name || p.snap_user_name || p.id, snap_user_name: p.snap_user_name || null, org_id: org.id });
        }
        url = pj.paging?.next_link || null;
      }
    } catch (_) { /* profile scope not granted, or the organization has none: the dashboard tells the person to create one */ }
  }
  return { adAccounts, profiles };
}


// POST/PUT JSON to Snapchat and return the first created entity. Snapchat answers with a list and a per-item status.
async function snapSend(method, url, token, key, body) {
  const r = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  const item = (j[key] || [])[0] || {};
  const ok = r.ok && String(item.sub_request_status || j.request_status || "").toLowerCase() === "success";
  if (!ok) {
    const why = item.sub_request_error_reason || j.display_message || j.debug_message || j.error_description || `HTTP ${r.status}`;
    throw new Error(`Snapchat said no (${key}): ${String(why).slice(0, 220)}`);
  }
  return item[key.replace(/s$/, "")] || item;
}

const sha = (v) => crypto.createHash("sha256").update(String(v)).digest("hex");
const CAPI = "https://tr.snapchat.com/v3";
// One call to Snapchat's Conversions API. validate=true only checks the payload; testCode keeps the event out of real reporting.
async function snapCapi(token, pixelId, events, { validate = false, testCode = "" } = {}) {
  const url = `${CAPI}/${pixelId}/events${validate ? "/validate" : ""}?access_token=${encodeURIComponent(token)}`;
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: events, ...(testCode ? { test_event_code: testCode } : {}) }) });
  const j = await r.json().catch(() => ({}));
  return { http: r.status, ok: r.ok && String(j.status || "").toUpperCase() !== "INVALID", body: j };
}

const SUPA_HOST = new URL(SUPA).host;
// Snapchat rejects emoji (and most symbols) in a brand name, and profile names often have them.
const cleanBrand = (v) => String(v || "").replace(/[^\p{L}\p{N} &'.\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 32);
// Width and height of a JPEG or PNG, read from the file header (no libraries).
function imageSize(b) {
  try {
    if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length - 9) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1];
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        i += 2 + b.readUInt16BE(i + 2);
      }
    }
  } catch (_) { /* unreadable header: let Snapchat decide */ }
  return null;
}
// ---- Tall picture fitting (AI apps) ----
// Snapchat shows ads on a tall 9:16 screen. A picture of any shape is placed whole on a 1080x1920 canvas over a soft blurred copy of itself
// (the same look the dashboard makes in the browser). ffmpeg comes from the ffmpeg-static package; it is only loaded when a picture needs fitting.
let ffmpegBin = null;
function ffmpegPath() {
  if (ffmpegBin) return ffmpegBin;
  const p = require("ffmpeg-static");
  try { fs.accessSync(p, fs.constants.X_OK); ffmpegBin = p; return p; } catch (_) { /* the zip lost the run permission: use a copy */ }
  const q = "/tmp/ffmpeg";
  if (!fs.existsSync(q)) { fs.copyFileSync(p, q); fs.chmodSync(q, 0o755); }
  ffmpegBin = q; return q;
}
function fitTallJpeg(buf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fit-"));
  const src = path.join(dir, "in"), out = path.join(dir, "out.jpg");
  fs.writeFileSync(src, buf);
  const filter = "[0:v]split=2[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=40[bg];[b]scale=1080:1920:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,format=yuvj420p";
  return new Promise((resolve, reject) => {
    let err = "";
    const pr = spawn(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-y", "-i", src, "-filter_complex", filter, "-frames:v", "1", "-q:v", "3", out]);
    const t = setTimeout(() => pr.kill("SIGKILL"), 20000);
    pr.stderr.on("data", (d) => { err += d; });
    pr.on("error", (e) => { clearTimeout(t); reject(new Error("Could not fit the picture to Snapchat's tall screen: " + e.message)); });
    pr.on("close", (code) => {
      clearTimeout(t);
      try {
        if (code !== 0 || !fs.existsSync(out)) throw new Error("Could not fit this picture to Snapchat's tall screen" + (err ? ": " + err.slice(0, 120) : "."));
        const jpg = fs.readFileSync(out);
        if (jpg.length > 5 * 1024 * 1024) throw new Error("This picture is over 5 MB, Snapchat's limit.");
        resolve(jpg);
      } catch (e) { reject(e); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });
  });
}

async function fetchMedia(mediaUrl, allowData, fit = false) {
  // Only for AWS-signed direct invokes (the build machine's backend tests): a picture passed inline as data:image/...;base64,...
  const m = allowData && /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(mediaUrl));
  if (m) {
    const buf = Buffer.from(m[2], "base64");
    if (buf.length > 5 * 1024 * 1024) throw new Error("This picture is over 5 MB, Snapchat's limit.");
    return { buf, type: m[1], isVideo: false, name: m[1] === "image/png" ? "test.png" : "test.jpg" };
  }
  let u; try { u = new URL(mediaUrl); } catch (_) { throw new Error("The picture or video link is not valid."); }
  // Our own storage, or any public https address (a creative library link can sit on R2 or the seller's own domain). Never an IP address or an internal name.
  if (u.protocol !== "https:" || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(":") || u.hostname === "localhost" || /\.(internal|local|localhost)$/.test(u.hostname)) throw new Error("Use a picture or video from your Revora vault (an https link).");
  const r = await fetch(u);
  if (!r.ok) throw new Error("Could not read the picture or video (" + r.status + ").");
  const buf = Buffer.from(await r.arrayBuffer());
  const type = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const isVideo = type.startsWith("video/"), isImage = type === "image/jpeg" || type === "image/png";
  // fit: the AI apps cannot crop a picture themselves, so any picture (JPG, PNG, WebP, GIF, any shape) is placed on the tall screen here.
  if (fit && !isVideo && /^image\/(jpeg|png|webp|gif)$/.test(type)) {
    const d0 = isImage ? imageSize(buf) : null;
    const tall = d0 && Math.abs(d0.w / d0.h - 9 / 16) <= 0.03 && d0.w >= 540 && buf.length <= 5 * 1024 * 1024;
    if (!tall) return { buf: await fitTallJpeg(buf), type: "image/jpeg", isVideo: false, name: "fit-" + (u.pathname.split("/").pop() || "image").replace(/\.[^.]+$/, "") + ".jpg", fitted: true };
  }
  if (!isVideo && !isImage) throw new Error("Snapchat takes JPG or PNG pictures and MP4 or MOV videos.");
  if (isImage && buf.length > 5 * 1024 * 1024) throw new Error("This picture is over 5 MB, Snapchat's limit.");
  if (isImage) {
    const d = imageSize(buf);
    if (d && Math.abs(d.w / d.h - 9 / 16) > 0.03) throw new Error(`This picture is ${d.w}x${d.h}. Snapchat needs a tall 9:16 picture (1080x1920). Make a tall version first.`);
    if (d && d.w < 540) throw new Error(`This picture is only ${d.w} pixels wide. Snapchat needs at least 540x960, ideally 1080x1920.`);
  }
  if (isVideo && buf.length > 32 * 1024 * 1024) throw new Error("This video is over 32 MB. Snapchat needs a smaller file.");
  return { buf, type, isVideo, name: u.pathname.split("/").pop() || (isVideo ? "video.mp4" : "image.jpg") };
}

async function uploadSnapMedia(token, accountId, m, label) {
  const made = await snapSend("POST", `${ADS_API}/adaccounts/${accountId}/media`, token, "media", { media: [{ name: label, type: m.isVideo ? "VIDEO" : "IMAGE", ad_account_id: accountId }] });
  const fd = new FormData();
  fd.append("file", new Blob([m.buf], { type: m.type }), m.name);
  const up = await fetch(`${ADS_API}/media/${made.id}/upload`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
  if (!up.ok) { const j = await up.json().catch(() => ({})); throw new Error(`Snapchat would not take the file: ${String(j.debug_message || j.display_message || up.status).slice(0, 200)}`); }
  // Videos are processed after upload: wait until Snapchat says READY.
  for (let i = 0; i < 20; i++) {
    const st = (await snapGet(`${ADS_API}/media/${made.id}`, token)).media?.[0]?.media?.media_status;
    if (st === "READY") return made.id;
    await new Promise((res) => setTimeout(res, 3000));
  }
  throw new Error("Snapchat is still processing the video. Try again in a minute.");
}

// Pick (or keep) the default ad account, Public Profile and Snap Pixel. Keeps the saved choice while it is still valid.
function pickDefaults(conn, adAccounts, profiles) {
  const acct = adAccounts.find((a) => a.id === conn?.default_ad_account_id)
    || [...adAccounts].sort((x, y) => score(y) - score(x))[0];
  function score(a) { return (a.status === "ACTIVE" ? 4 : 0) + ((a.pixels || []).length ? 2 : 0) + (profiles.some((p) => p.org_id === a.org_id) ? 1 : 0); }
  if (!acct) return { default_ad_account_id: null, default_profile_id: null, default_pixel_id: null };
  const profile = profiles.find((p) => p.id === conn?.default_profile_id && p.org_id === acct.org_id) || profiles.find((p) => p.org_id === acct.org_id) || null;
  const pixel = (acct.pixels || []).find((x) => x.id === conn?.default_pixel_id) || (acct.pixels || [])[0] || null;
  return { default_ad_account_id: acct.id, default_profile_id: profile?.id || null, default_pixel_id: pixel?.id || null };
}

async function saveConnection(who, token, tokenJson) {
  const me = (await snapGet(`${ADS_API}/me`, token)).me || {};
  const { adAccounts, profiles } = await readAccounts(token);
  const row = {
    company_id: who.companyId, platform: "snapchat", external_user_id: String(me.id || "unknown"),
    external_user_name: me.display_name || me.snapchat_username || me.email || null, status: "active",
    scopes: tokenJson.scope || SNAP_SCOPES, ad_accounts: adAccounts, profiles, connected_by: who.userId,
    last_synced_at: new Date().toISOString(), last_error: null,
  };
  let saved = (await rest("platform_connections?on_conflict=company_id,platform,external_user_id", { method: "POST", body: row, prefer: "resolution=merge-duplicates,return=representation" }))[0];
  saved = (await rest(`platform_connections?id=eq.${saved.id}`, { method: "PATCH", prefer: "return=representation", body: pickDefaults(saved, adAccounts, profiles) }))[0] || saved;
  await rest("platform_tokens?on_conflict=connection_id", {
    method: "POST", prefer: "resolution=merge-duplicates",
    body: { connection_id: saved.id, access_token: tokenJson.access_token, refresh_token: tokenJson.refresh_token, expires_at: new Date(Date.now() + (tokenJson.expires_in || 3600) * 1000).toISOString(), updated_at: new Date().toISOString() },
  });
  return saved;
}

async function ownConnection(who, id, platform = "snapchat") {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return null;
  return (await rest(`platform_connections?id=eq.${id}&company_id=eq.${who.companyId}&platform=eq.${platform}&select=*&limit=1`))[0] || null;
}

// ---- Results helpers ----
const statsCache = new Map();
const r2 = (n) => Math.round(n * 100) / 100;
// Offset of a time zone from UTC at an instant, in ms.
function tzOffsetMs(tz, date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(date.getTime() / 1000) * 1000;
}
// The instant of local midnight, `back` days ago, in the account's own time zone.
function localMidnight(tz, back) {
  let tzz = tz; try { tzOffsetMs(tzz, new Date()); } catch (_) { tzz = "UTC"; }
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tzz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const dayUtc = Date.UTC(+p.year, +p.month - 1, +p.day - back);
  let t = dayUtc - tzOffsetMs(tzz, new Date(dayUtc));
  t = dayUtc - tzOffsetMs(tzz, new Date(t)); // second pass for time zones that change offset that day
  return new Date(t);
}
function statsWindow(range, tz) {
  const days = { today: 1, yesterday: 1, last_7_days: 7, last_30_days: 30 }[range];
  const back = range === "today" ? 0 : range === "yesterday" ? 1 : days - 1;
  const start = localMidnight(tz, back);
  const end = range === "yesterday" ? localMidnight(tz, 0) : localMidnight(tz, -1); // the end of the window is the next midnight
  return { start: start.toISOString(), end: end.toISOString(), days };
}
function dayLabel(iso, tz) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)); } catch (_) { return String(iso || "").slice(0, 10); }
}
// Snapchat answers with a list per entity, each holding a day-by-day series. Money comes back in millionths of the account currency.
function summarize(j, days, tz) {
  const series = [];
  const ts = (j.timeseries_stats || [])[0]?.timeseries_stat?.timeseries || [];
  for (const d of ts) {
    const st = d.stats || {};
    series.push({ day: dayLabel(d.start_time, tz), spend: r2((st.spend || 0) / 1e6), impressions: st.impressions || 0, clicks: st.swipes || 0, purchases: st.conversion_purchases || 0, purchase_value: r2((st.conversion_purchases_value || 0) / 1e6), sign_ups: st.conversion_sign_ups || 0 });
  }
  const sum = (k) => series.reduce((a, x) => a + (x[k] || 0), 0);
  const spend = r2(sum("spend")), impressions = sum("impressions"), clicks = sum("clicks"), purchases = sum("purchases"), purchase_value = r2(sum("purchase_value")), sign_ups = sum("sign_ups");
  return {
    spend, impressions, clicks, purchases, purchase_value, sign_ups,
    ctr: impressions ? r2((clicks / impressions) * 100) : null,
    cpm: impressions ? r2((spend / impressions) * 1000) : null,
    cost_per_click: clicks ? r2(spend / clicks) : null,
    cost_per_purchase: purchases ? r2(spend / purchases) : null,
    cost_per_sign_up: sign_ups ? r2(spend / sign_ups) : null,
    roas: spend > 0 && purchase_value > 0 ? r2(purchase_value / spend) : null,
    daily: series.slice(-Math.max(days, 1)),
  };
}


// ---- Ads Manager (all campaigns, ad squads and ads of one Snapchat ad account, shaped like the Meta rows) ----
const MGR_FIELD_TIERS = [
  // checkout, video watching, shares and saves too; if Snapchat does not accept one of these names the call falls back to the set below
  "impressions,swipes,spend,uniques,conversion_purchases,conversion_purchases_value,conversion_add_cart,conversion_page_views,conversion_view_content,conversion_sign_ups,conversion_start_checkout,video_views,view_completion,quartile_1,quartile_2,quartile_3,shares,saves",
  "impressions,swipes,spend,uniques,conversion_purchases,conversion_purchases_value,conversion_add_cart,conversion_page_views,conversion_view_content,conversion_sign_ups",
  "impressions,swipes,spend,uniques,conversion_purchases,conversion_purchases_value,conversion_add_cart",
  "impressions,swipes,spend",
];
function mgrWindow(range, tz) {
  const days = { today: 1, yesterday: 1, last3: 3, last7: 7, last30: 30, lifetime: 90 }[range] || 7;
  const start = localMidnight(tz, range === "today" ? 0 : range === "yesterday" ? 1 : days - 1);
  const end = range === "yesterday" ? localMidnight(tz, 0) : localMidnight(tz, -1);
  return { start: start.toISOString(), end: end.toISOString(), days };
}
// Follow Snapchat's paging for a list (campaigns, ad squads, ads).
async function snapList(url, token, key, inner) {
  const out = [];
  let next = url;
  for (let i = 0; next && i < 8; i++) {
    const j = await snapGet(next, token);
    for (const x of j[key] || []) { const e = x[inner]; if (e) out.push(e); }
    next = j.paging && j.paging.next_link ? j.paging.next_link : null;
  }
  return out;
}
// Add up Snapchat stats (TOTAL or per-day) into one plain object per entity id. Money from Snapchat is in micro units.
function addStats(into, id, st) {
  const m = into.get(id) || { spend: 0, impressions: 0, clicks: 0, reach: 0, purchases: 0, purchase_value: 0, add_to_cart: 0, page_views: 0, view_content: 0, sign_ups: 0 };
  m.spend += (st.spend || 0) / 1e6; m.impressions += st.impressions || 0; m.clicks += st.swipes || 0; m.reach = Math.max(m.reach, st.uniques || 0);
  m.purchases += st.conversion_purchases || 0; m.purchase_value += (st.conversion_purchases_value || 0) / 1e6; m.add_to_cart += st.conversion_add_cart || 0;
  m.page_views += st.conversion_page_views || 0; m.view_content += st.conversion_view_content || 0; m.sign_ups += st.conversion_sign_ups || 0;
  m.initiate_checkout = (m.initiate_checkout || 0) + (st.conversion_start_checkout || 0); m.video_plays = (m.video_plays || 0) + (st.video_views || 0); m.video_thruplays = (m.video_thruplays || 0) + (st.view_completion || 0);
  m.video_p25 = (m.video_p25 || 0) + (st.quartile_1 || 0); m.video_p50 = (m.video_p50 || 0) + (st.quartile_2 || 0); m.video_p75 = (m.video_p75 || 0) + (st.quartile_3 || 0); m.shares = (m.shares || 0) + (st.shares || 0); m.saves = (m.saves || 0) + (st.saves || 0);
  into.set(id, m);
}
function parseStats(j, fallbackId) {
  const into = new Map();
  for (const x of j.total_stats || []) { const t = x.total_stat || {}; addStats(into, t.id || fallbackId, t.stats || {}); }
  for (const x of j.timeseries_stats || []) {
    const t = x.timeseries_stat || {};
    const id = t.id || fallbackId;
    const tot = { spend: 0, impressions: 0, swipes: 0, uniques: 0, conversion_purchases: 0, conversion_purchases_value: 0, conversion_add_cart: 0, conversion_page_views: 0, conversion_view_content: 0, conversion_sign_ups: 0 };
    for (const d of t.timeseries || []) for (const k of Object.keys(tot)) tot[k] += (d.stats || {})[k] || 0;
    addStats(into, id, tot);
  }
  return into;
}
async function statsTiered(urlFor) {
  let lastErr = null;
  for (const f of MGR_FIELD_TIERS) { try { return await urlFor(f); } catch (e) { lastErr = e; } }
  throw lastErr;
}
const REVIEW_PENDING = /PENDING|REVIEW/i, REVIEW_BAD = /REJECT|DISAPPROV/i;
function mgrResult(goal, m) {
  const g = String(goal || "").toUpperCase();
  if (g.includes("PURCHASE")) return { results: m.purchases, label: "Purchases" };
  if (g.includes("SIGN")) return { results: m.sign_ups, label: "Sign-ups" };
  if (g.includes("LANDING_PAGE")) return { results: m.page_views, label: "Page views" };
  if (g.includes("SWIPE")) return { results: m.clicks, label: "Swipes" };
  if (m.purchases) return { results: m.purchases, label: "Purchases" };
  return { results: m.page_views || m.clicks, label: m.page_views ? "Page views" : "Swipes" };
}
function mgrRow(base, m, goal) {
  const r = mgrResult(goal, m), spend = r2(m.spend);
  return { ...base, spend, impressions: m.impressions, reach: m.reach, clicks: m.clicks, ctr: m.impressions ? r2(m.clicks / m.impressions * 100) : 0, cpm: m.impressions ? r2(spend / m.impressions * 1000) : 0,
    frequency: m.reach ? r2(m.impressions / m.reach) : 0, purchases: m.purchases, cost_per_purchase: m.purchases ? r2(spend / m.purchases) : null, purchase_value: r2(m.purchase_value),
    landing_page_views: m.page_views, cost_per_landing_page_view: m.page_views ? r2(spend / m.page_views) : null, add_to_cart: m.add_to_cart, view_content: m.view_content, sign_ups: m.sign_ups,
    initiate_checkout: m.initiate_checkout || 0, video_plays: m.video_plays || 0, video_thruplays: m.video_thruplays || 0, video_p25: m.video_p25 || 0, video_p50: m.video_p50 || 0, video_p75: m.video_p75 || 0, video_p100: m.video_p100 || 0,
    reactions: m.reactions || 0, comments: m.comments || 0, shares: m.shares || 0, saves: m.saves || 0,
    results: r.results, result_label: r.label, cost_per_result: r.results ? r2(spend / r.results) : null };
}

const routes = {
  async "/snap/start"(who) {
    if (!SNAP_ID || !SNAP_SECRET) return reply(500, { error: "Snapchat is not set up on the server yet." });
    const state = crypto.randomBytes(24).toString("hex");
    await rest("platform_oauth_states", { method: "POST", body: { state, company_id: who.companyId, user_id: who.userId, platform: "snapchat", redirect_uri: SNAP_REDIRECT } });
    const q = new URLSearchParams({ client_id: SNAP_ID, redirect_uri: SNAP_REDIRECT, response_type: "code", scope: SNAP_SCOPES, state });
    return reply(200, { url: `${SNAP_AUTH}/authorize?${q}` });
  },

  // No Revora login needed here: the person comes back from Snapchat, often in a different browser than the app (an installed phone app
  // opens Safari). The one-time state we saved in /snap/start is the proof: unguessable, single use, 15 minutes, and tied to the person.
  async "/snap/callback"(_none, b) {
    const code = String(b.code || ""), state = String(b.state || "");
    if (!code || !/^[0-9a-f]{48}$/.test(state)) return reply(400, { error: "That Snapchat login link is not valid. Start again." });
    const s = (await rest(`platform_oauth_states?state=eq.${state}&select=*&limit=1`))[0];
    if (s) await rest(`platform_oauth_states?state=eq.${state}`, { method: "DELETE" }); // single use
    if (!s || Date.now() - new Date(s.created_at).getTime() > 15 * 60000) return reply(400, { error: "That Snapchat login expired. Start again." });
    const p = (await rest(`profiles?id=eq.${s.user_id}&select=company_id,role&limit=1`))[0];
    if (!p || p.company_id !== s.company_id || !ALLOWED_ROLES.includes(p.role)) return reply(403, { error: "This login is not allowed to connect ad platforms." });
    const who = { userId: s.user_id, companyId: s.company_id, role: p.role };
    const tj = await snapToken({ grant_type: "authorization_code", code, redirect_uri: s.redirect_uri });
    const conn = await saveConnection(who, tj.access_token, tj);
    // Only counts go back: this route has no Revora login, so it never returns account details.
    return reply(200, { ok: true, accounts: (conn.ad_accounts || []).length, profiles: (conn.profiles || []).length });
  },

  async "/snap/refresh"(who, b) {
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    try {
      const token = await accessTokenFor(c.id);
      const { adAccounts, profiles } = await readAccounts(token);
      const upd = (await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", prefer: "return=representation", body: { ...pickDefaults(c, adAccounts, profiles), ad_accounts: adAccounts, profiles, status: "active", last_synced_at: new Date().toISOString(), last_error: null } }))[0];
      return reply(200, { connection: upd });
    } catch (e) {
      await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", body: { ...(loginLost(e) ? { status: "error" } : {}), last_error: String(e.message || e).slice(0, 300) } }).catch(() => {});
      return reply(502, { error: String(e.message || e) });
    }
  },

  // Read-only check of what the saved login can reach, per ad account: status, funding, Snap Pixel, existing campaigns, Public Profiles.
  // Never returns tokens or the pixel's script. Each lookup reports its own error so one missing permission shows up clearly.
  async "/snap/inspect"(who, b) {
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    const token = await accessTokenFor(c.id);
    const tryGet = async (url, pick) => { try { return { ok: true, data: pick(await snapGet(url, token)) }; } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 200) }; } };
    const out = [];
    for (const a of c.ad_accounts || []) {
      const acct = await tryGet(`${ADS_API}/adaccounts/${a.id}`, (j) => { const x = j.adaccounts?.[0]?.adaccount || {}; return { name: x.name, status: x.status, currency: x.currency, type: x.type, timezone: x.timezone, funding_source_ids: x.funding_source_ids || [], advertiser: x.advertiser, billing_type: x.billing_type, lifetime_spend_cap_micro: x.lifetime_spend_cap_micro, agency_representing_client: x.agency_representing_client }; });
      const pixels = await tryGet(`${ADS_API}/adaccounts/${a.id}/pixels`, (j) => (j.pixels || []).map((x) => ({ id: x.pixel?.id, name: x.pixel?.name, status: x.pixel?.status, domains: x.pixel?.pixel_domains || x.pixel?.domains || null })));
      const funding = await tryGet(`${ADS_API}/organizations/${a.org_id}/fundingsources`, (j) => (j.fundingsources || []).map((x) => ({ id: x.fundingsource?.id, type: x.fundingsource?.type, status: x.fundingsource?.status, currency: x.fundingsource?.currency })));
      const campaigns = await tryGet(`${ADS_API}/adaccounts/${a.id}/campaigns?limit=50`, (j) => (j.campaigns || []).map((x) => ({ id: x.campaign?.id, name: x.campaign?.name, status: x.campaign?.status })));
      out.push({ id: a.id, name: a.name, currency: a.currency, org_id: a.org_id, roles: a.roles, account: acct, pixels, funding_sources_in_org: funding, campaigns });
    }
    return reply(200, { ok: true, profiles: c.profiles || [], scopes: c.scopes, accounts: out });
  },

  // Creates the whole campaign on Snapchat: one campaign, one ad squad (budget and targeting), and one creative + ad for each picture or video.
  // Budgets are in the ad account's own currency. "paused" (the default) creates everything switched off.
  async "/snap/launch"(who, b) {
    // No connection given (the AI apps): use the company's active Snapchat login that holds the chosen (or default) ad account.
    if (!b.connection_id) {
      const all = await rest(`platform_connections?company_id=eq.${who.companyId}&platform=eq.snapchat&status=eq.active&select=id,ad_accounts,default_ad_account_id&order=connected_at.asc`);
      const hit = (b.ad_account_id ? all.find((x) => (x.ad_accounts || []).some((a) => a.id === b.ad_account_id)) : all.find((x) => x.default_ad_account_id) || all[0]);
      if (!hit) return reply(404, { error: "No Snapchat login is connected. Connect Snapchat in Revora under Settings, Ad accounts." });
      b = { ...b, connection_id: hit.id };
    }
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    if (!b.ad_account_id) b = { ...b, ad_account_id: c.default_ad_account_id };
    if (!b.profile_id) b = { ...b, profile_id: c.default_profile_id };
    if (!b.pixel_id && b.goal && b.goal !== "traffic") b = { ...b, pixel_id: c.default_pixel_id };
    const acct = (c.ad_accounts || []).find((a) => a.id === b.ad_account_id);
    if (!acct) return reply(400, { error: "That ad account is not on this Snapchat login." });
    const profile = (c.profiles || []).find((p) => p.id === b.profile_id);
    if (!profile) return reply(400, { error: "Choose a Snapchat Public Profile for this ad." });
    const name = String(b.name || "").trim().slice(0, 100);
    let url; try { url = new URL(String(b.url || "")); } catch (_) { url = null; }
    if (!name) return reply(400, { error: "Give the campaign a name." });
    if (!url || url.protocol !== "https:") return reply(400, { error: "The website link must start with https://" });
    // one entry per ad; a single { media_url, headline } on the request itself still works
    const adsIn = (Array.isArray(b.ads) && b.ads.length ? b.ads : [{ media_url: b.media_url, headline: b.headline, name: b.ad_name }]).slice(0, 20);
    const ads = adsIn.map((x, i) => ({ media_url: String(x.media_url || ""), headline: String(x.headline || "").trim().slice(0, 34), name: String(x.name || "").trim().slice(0, 80) || `${name} ${i + 1}` }));
    const noHead = ads.findIndex((x) => !x.headline);
    if (noHead >= 0) return reply(400, { error: `Ad ${noHead + 1} needs a headline (up to 34 characters).` });
    const budget = Number(b.daily_budget);
    if (!(budget >= 5) || budget > 100000) return reply(400, { error: `The daily budget must be at least 5 ${acct.currency}.` });
    const goal = ["traffic", "sales", "leads"].includes(b.goal) ? b.goal : "traffic";
    const pixelGoals = { sales: "PIXEL_PURCHASE", leads: "PIXEL_SIGNUP", traffic: "SWIPES" };
    if (goal !== "traffic" && !(acct.pixels || []).some((p) => p.id === b.pixel_id)) return reply(400, { error: "Sales and leads goals need one of this ad account's Snap Pixels. Pick Traffic, or create a pixel in Snapchat Ads Manager and press Refresh." });
    const countries = (Array.isArray(b.countries) && b.countries.length ? b.countries : ["ng"]).map((x) => String(x).toLowerCase()).filter((x) => /^[a-z]{2}$/.test(x)).slice(0, 25);
    if (!countries.length) return reply(400, { error: "Choose at least one country." });
    const minAge = Math.max(13, Math.min(Number(b.min_age) || 18, 50)), maxAge = Math.max(minAge, Math.min(Number(b.max_age) || 50, 50));
    const gender = b.gender === "MALE" || b.gender === "FEMALE" ? b.gender : null;
    const status = b.paused === false ? "ACTIVE" : "PAUSED"; // paused unless the caller says to start (the dashboard and AI apps always say)
    const soon = Date.now() + 60000, asked = b.start_time ? new Date(b.start_time).getTime() : 0;
    if (b.start_time && !(asked > 0)) return reply(400, { error: "That start time is not a valid date." });
    if (asked > Date.now() + 180 * 86400000) return reply(400, { error: "Snapchat campaigns can be scheduled up to 6 months ahead." });
    const start = new Date(asked > soon ? asked : soon).toISOString();
    const scheduled = asked > Date.now() + 5 * 60000;
    const endAt = b.end_time ? new Date(b.end_time).getTime() : 0;
    if (b.end_time && !(endAt > 0)) return reply(400, { error: "That end time is not a valid date." });
    if (endAt && endAt <= Date.parse(start)) return reply(400, { error: "The end time must be after the start time." });
    const end = endAt > Date.parse(start) ? new Date(endAt).toISOString() : null;
    // Snapchat website ads refuse LEARN_MORE ("invalid call to action"), so it is sent as MORE
    const cta = (b.cta === "LEARN_MORE" ? "MORE" : ["SHOP_NOW", "ORDER_NOW", "MORE", "SIGN_UP", "BOOK_NOW", "GET_NOW", "VIEW"].includes(b.cta) ? b.cta : "SHOP_NOW");
    const micro = Math.round(budget * 1e6);
    // One ad squad per entry of b.squads (each with its own budget, countries, ages and gender); without b.squads, one squad from the request's own fields (as before).
    const squads = [];
    for (const [i, x] of (Array.isArray(b.squads) && b.squads.length ? b.squads.slice(0, 10) : [{}]).entries()) {
      const sb = Number(x.daily_budget != null ? x.daily_budget : b.daily_budget);
      if (!(sb >= 5) || sb > 100000) return reply(400, { error: `The daily budget${i || b.squads ? " of ad set " + (i + 1) : ""} must be at least 5 ${acct.currency}.` });
      const sc = (Array.isArray(x.countries) && x.countries.length ? x.countries : countries).map((v) => String(v).toLowerCase()).filter((v) => /^[a-z]{2}$/.test(v)).slice(0, 25);
      if (!sc.length) return reply(400, { error: "Choose at least one country." });
      const lo = Math.max(13, Math.min(Number(x.min_age != null ? x.min_age : minAge) || 18, 50)), hi = Math.max(lo, Math.min(Number(x.max_age != null ? x.max_age : maxAge) || 50, 50));
      const g = (x.gender !== undefined ? x.gender : gender);
      squads.push({ name: String(x.name || "").trim().slice(0, 100) || name + " ad squad" + (i ? " " + (i + 1) : ""), micro: Math.round(sb * 1e6), countries: sc, minAge: lo, maxAge: hi, gender: g === "MALE" || g === "FEMALE" ? g : null });
    }

    const row = { company_id: who.companyId, platform: "snapchat", connection_id: c.id, ad_account_id: acct.id, currency: acct.currency, name, goal, daily_budget_micro: squads.reduce((n, x) => n + x.micro, 0), landing_url: url.href, creative_url: ads[0].media_url.slice(0, 500), created_by: who.userId || null, status: "created", start_time: start, end_time: end };
    const made = { ads: [] };
    let token = null;

    // The approval card: everything the person is about to agree to, in plain facts. Nothing is created on Snapchat.
    if (b.dry_run === true) {
      try {
        for (const x of ads) await fetchMedia(x.media_url, who.internal === true, b.fit_tall === true); // every picture or video must pass Snapchat's rules now, not after the person said yes
      } catch (e) { return reply(400, { error: String(e.message || e).slice(0, 300) }); }
      const warnings = [];
      for (const i of (acct.billing && acct.billing.issues) || []) warnings.push(i.text);
      if (acct.status && String(acct.status).toUpperCase() !== "ACTIVE" && !warnings.length) warnings.push(`This ad account shows as ${String(acct.status).toUpperCase()} on Snapchat.`);
      const days = end ? Math.max(1, Math.ceil((Date.parse(end) - Date.parse(start)) / 86400000)) : null;
      return reply(200, { ok: true, dry_run: true, card: {
        platform: "Snapchat", name, goal, goal_label: { traffic: "Website visits", sales: "Sales on your website", leads: "Sign-ups / leads" }[goal],
        ad_account: acct.name, currency: acct.currency, daily_budget: budget, ...(days ? { days, most_you_can_spend: Math.round(budget * days * 100) / 100 } : { runs_until: "you pause it" }),
        starts: scheduled ? start : (status === "ACTIVE" ? "now (Snapchat reviews new ads first)" : "when you switch it on"), ends: end,
        will_be: status === "ACTIVE" ? (scheduled ? "scheduled" : "live") : "created paused (no spend until switched on)",
        countries: countries.map((x) => x.toUpperCase()), ages: `${minAge}-${maxAge}`, gender: gender ? gender.toLowerCase() : "everyone",
        profile: profile.name, pixel: goal === "traffic" ? null : ((acct.pixels || []).find((x) => x.id === b.pixel_id)?.name || b.pixel_id), link: url.href, call_to_action: cta,
        ads: ads.map((x) => ({ name: x.name, headline: x.headline, media: x.media_url })), warnings,
      } });
    }

    try {
      token = await accessTokenFor(c.id);
      const files = [];
      for (const x of ads) files.push(await fetchMedia(x.media_url, who.internal === true, b.fit_tall === true)); // check every file before anything is created on Snapchat
      made.campaign = (await snapSend("POST", `${ADS_API}/adaccounts/${acct.id}/campaigns`, token, "campaigns", { campaigns: [{
        ad_account_id: acct.id, name, status, start_time: start, ...(end ? { end_time: end } : {}), objective: "WEB_CONVERSION",
      }] })).id;
      // the creatives are made once; every ad squad then gets its own ad for each creative
      const creatives = [];
      for (let i = 0; i < ads.length; i++) {
        const x = ads[i];
        const mediaId = await uploadSnapMedia(token, acct.id, files[i], x.name + " media");
        const creativeId = (await snapSend("POST", `${ADS_API}/adaccounts/${acct.id}/creatives`, token, "creatives", { creatives: [{
          ad_account_id: acct.id, name: x.name + " creative", type: "WEB_VIEW", headline: x.headline, brand_name: cleanBrand(b.brand_name) || cleanBrand(profile.name) || undefined,
          call_to_action: cta, top_snap_media_id: mediaId, shareable: true, profile_properties: { profile_id: profile.id },
          web_view_properties: { url: url.href, allow_snap_javascript_sdk: false, use_immersive_mode: false, deep_link_urls: [], block_preload: true },
        }] })).id;
        creatives.push({ id: creativeId, name: x.name });
      }
      made.adsquads = [];
      for (const sq of squads) {
        const squadId = (await snapSend("POST", `${ADS_API}/campaigns/${made.campaign}/adsquads`, token, "adsquads", { adsquads: [{
          campaign_id: made.campaign, name: sq.name, type: "SNAP_ADS", status, billing_event: "IMPRESSION", bid_strategy: "AUTO_BID",
          daily_budget_micro: sq.micro, start_time: start, ...(end ? { end_time: end } : {}), optimization_goal: pixelGoals[goal], ...(goal !== "traffic" ? { pixel_id: b.pixel_id } : {}),
          placement_v2: { config: "AUTOMATIC" },
          targeting: { regulated_content: false, geos: sq.countries.map((country_code) => ({ country_code })), demographics: [{ min_age: String(sq.minAge), max_age: String(sq.maxAge), ...(sq.gender ? { gender: sq.gender } : {}) }] },
        }] })).id;
        made.adsquads.push(squadId);
        if (!made.adsquad) made.adsquad = squadId;
        for (const cr of creatives) {
          const adId = (await snapSend("POST", `${ADS_API}/adsquads/${squadId}/ads`, token, "ads", { ads: [{
            ad_squad_id: squadId, creative_id: cr.id, name: cr.name, type: "REMOTE_WEBPAGE", status,
          }] })).id;
          made.ads.push({ creative: cr.id, ad: adId });
        }
      }
      const saved = (await rest("platform_campaigns", { method: "POST", prefer: "return=representation", body: { ...row, status: status === "ACTIVE" ? (scheduled ? "scheduled" : "active") : "paused", external_campaign_id: made.campaign, external_adsquad_id: made.adsquad, external_creative_id: made.ads[0]?.creative || null, external_ad_id: made.ads[0]?.ad || null } }))[0];
      return reply(200, { ok: true, id: saved.id, status: saved.status, currency: acct.currency, squads: made.adsquads.length, ids: made });
    } catch (e) {
      let msg = String(e.message || e).slice(0, 300);
      if (/ineligible for PIXEL_/.test(msg)) msg = "Snapchat will not optimise for this goal yet: the pixel has not recorded enough of that event. Launch a Traffic campaign first, or wait until the pixel has recorded real sales or sign-ups.";
      // All or nothing: take back what this attempt already created, so no empty campaign is left in the ad account.
      let removed = false;
      if (made.campaign && token) {
        try { const d = await fetch(`${ADS_API}/campaigns/${made.campaign}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }); removed = d.ok; } catch (_) { /* best effort */ }
      }
      if (removed) { made.removed = true; }
      await rest("platform_campaigns", { method: "POST", body: { ...row, status: "failed", error: msg, external_campaign_id: made.campaign || null, external_adsquad_id: made.adsquad || null, external_creative_id: made.ads[0]?.creative || null } }).catch(() => {});
      return reply(502, { error: msg, created: made });
    }
  },

  // The approval card only: same checks as a launch, never creates anything (a separate route so a preview can never launch by mistake).
  async "/snap/preview"(who, b) { return routes["/snap/launch"](who, { ...b, dry_run: true }); },

  // Results from Snapchat for the campaigns Revora made: spend, reach, clicks (swipes) and conversions, per campaign and per day.
  // Snapchat counts days in the ad account's own time zone, so the day boundaries are worked out per account. Money stays in each account's currency.
  async "/snap/stats"(who, b) {
    const range = ["today", "yesterday", "last_7_days", "last_30_days"].includes(b.range) ? b.range : "last_7_days";
    const key = `${who.companyId}|${range}|${b.campaign_id || ""}`;
    const hit = statsCache.get(key);
    if (hit && Date.now() - hit.at < 120000 && !b.fresh) return reply(200, hit.body);
    let q = `platform_campaigns?company_id=eq.${who.companyId}&platform=eq.snapchat&external_campaign_id=not.is.null&status=neq.failed&select=id,name,goal,currency,status,connection_id,ad_account_id,external_campaign_id,daily_budget_micro,start_time,end_time,created_at&order=created_at.desc&limit=20`;
    if (b.campaign_id) {
      const id = String(b.campaign_id);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(400, { error: "That campaign id is not valid." });
      q += `&or=(id.eq.${id},external_campaign_id.eq.${id})`;
    }
    const camps = await rest(q);
    if (!camps.length) return reply(200, { ok: true, range, campaigns: [], totals: [], note: "No Snapchat campaigns have been launched from Revora yet." });
    const tokens = new Map(), zones = new Map();
    const tokenFor = async (connId) => { if (!tokens.has(connId)) tokens.set(connId, accessTokenFor(connId).catch((e) => ({ error: String(e.message || e) }))); return tokens.get(connId); };
    const zoneFor = async (acctId, token) => {
      if (!zones.has(acctId)) zones.set(acctId, snapGet(`${ADS_API}/adaccounts/${acctId}`, token).then((j) => j.adaccounts?.[0]?.adaccount?.timezone || "UTC").catch(() => "UTC"));
      return zones.get(acctId);
    };
    const FIELDS = "impressions,swipes,spend,conversion_purchases,conversion_purchases_value,conversion_sign_ups,conversion_add_cart";
    const out = [];
    for (let i = 0; i < camps.length; i += 4) {
      out.push(...await Promise.all(camps.slice(i, i + 4).map(async (c) => {
        const base = { id: c.id, name: c.name, goal: c.goal, status: c.status, currency: c.currency, daily_budget: Number(c.daily_budget_micro) / 1e6, starts: c.start_time, ends: c.end_time, snapchat_campaign_id: c.external_campaign_id };
        try {
          const token = await tokenFor(c.connection_id);
          if (token && token.error) return { ...base, error: token.error };
          const tz = await zoneFor(c.ad_account_id, token);
          const win = statsWindow(range, tz);
          const url = (f) => `${ADS_API}/campaigns/${c.external_campaign_id}/stats?granularity=DAY&fields=${f}&start_time=${encodeURIComponent(win.start)}&end_time=${encodeURIComponent(win.end)}`;
          let j;
          try { j = await snapGet(url(FIELDS), token); }
          catch (e) { j = await snapGet(url("impressions,swipes,spend"), token); } // an account without conversion tracking still gets reach and spend
          return { ...base, ...summarize(j, win.days, tz) };
        } catch (e) { return { ...base, error: String(e.message || e).slice(0, 200) }; }
      })));
    }
    // Totals per currency: never add naira to dollars.
    const totals = [];
    for (const c of out) {
      if (c.error) continue;
      let t = totals.find((x) => x.currency === c.currency);
      if (!t) totals.push(t = { currency: c.currency, spend: 0, impressions: 0, clicks: 0, purchases: 0, purchase_value: 0, sign_ups: 0 });
      t.spend += c.spend; t.impressions += c.impressions; t.clicks += c.clicks; t.purchases += c.purchases; t.purchase_value += c.purchase_value; t.sign_ups += c.sign_ups;
    }
    for (const t of totals) { t.spend = r2(t.spend); t.purchase_value = r2(t.purchase_value); t.roas = t.spend > 0 && t.purchase_value > 0 ? r2(t.purchase_value / t.spend) : null; t.cost_per_purchase = t.purchases ? r2(t.spend / t.purchases) : null; }
    const body = { ok: true, range, campaigns: out, totals, note: "Snapchat can take a few hours to report conversions, and a purchase counts when Snapchat can match it to an ad click or view." };
    statsCache.set(key, { at: Date.now(), body });
    return reply(200, body);
  },

  // Signed direct invokes only (the build machine): delete test campaigns by id.
  async "/snap/cleanup"(who, b) {
    if (who.internal !== true) return reply(403, { error: "Not allowed." });
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    const token = await accessTokenFor(c.id);
    const out = [];
    for (const id of (Array.isArray(b.campaign_ids) ? b.campaign_ids : []).slice(0, 20)) {
      if (!/^[0-9a-f-]{36}$/i.test(String(id))) { out.push({ id, ok: false }); continue; }
      const d = await fetch(`${ADS_API}/campaigns/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      out.push({ id, ok: d.ok, status: d.status });
    }
    return reply(200, { ok: true, results: out });
  },

  // Signed direct invokes only: does Snapchat take our login token on the Conversions API? Sends a test purchase (validate, then a test-coded event).
  async "/snap/capi_test"(who, b) {
    if (who.internal !== true) return reply(403, { error: "Not allowed." });
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    const token = await accessTokenFor(c.id);
    const ev = [{ event_name: "PURCHASE", event_time: Date.now(), event_id: "revora-capi-test-" + Date.now(), action_source: "WEB", event_source_url: "https://revoracrm.app/",
      user_data: { em: [sha("test@revoracrm.app")], ph: [sha("2348000000000")], country: [sha("ng")], client_ip_address: "203.0.113.10", client_user_agent: "Mozilla/5.0 (RevoraTest)" },
      custom_data: { currency: "NGN", value: 1000, order_id: "revora-test" } }];
    return reply(200, { validate: await snapCapi(token, b.pixel_id, ev, { validate: true }), test_event: await snapCapi(token, b.pixel_id, ev, { testCode: b.test_code || "REVORA_TEST" }) });
  },

  // The person changes which ad account / profile / pixel Revora uses by default, or how purchases are sent to Snapchat.
  async "/snap/defaults"(who, b) {
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    const upd = {};
    if (b.ad_account_id !== undefined) {
      const a = (c.ad_accounts || []).find((x) => x.id === b.ad_account_id);
      if (!a) return reply(400, { error: "That ad account is not on this Snapchat login." });
      const picked = pickDefaults({ ...c, default_ad_account_id: a.id, default_profile_id: b.profile_id, default_pixel_id: b.pixel_id }, c.ad_accounts || [], c.profiles || []);
      Object.assign(upd, picked);
    }
    if (b.capi_mode !== undefined) {
      if (!["off", "attributed", "all"].includes(b.capi_mode)) return reply(400, { error: "Choose off, attributed or all." });
      upd.capi_mode = b.capi_mode;
    }
    if (!Object.keys(upd).length) return reply(400, { error: "Nothing to change." });
    const saved = (await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", prefer: "return=representation", body: upd }))[0];
    return reply(200, { connection: saved });
  },

  // Server to server (the order functions, with the service key): send one order's Purchase to Snapchat's Conversions API.
  // Skipped quietly when the company has no Snapchat login with a pixel, the mode is off, or (mode "attributed") the order has no Snapchat click id.
  async "/snap/event"(who, b) {
    if (who.internal !== true && who.server !== true) return reply(403, { error: "Not allowed." });
    const oid = String(b.order_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(oid)) return reply(400, { error: "order_id is required." });
    const o = (await rest(`orders?id=eq.${oid}&select=id,company_id,event_id,customer_name,customer_phone,customer_email,customer_city,customer_state,customer_country,order_value_naira,currency,product_name,quantity,delivered_at,sc_click_id,sc_cookie,snap_capi_sent_at&limit=1`))[0];
    if (!o) return reply(404, { error: "Order not found." });
    if (o.snap_capi_sent_at) return reply(200, { skipped: "already sent" });
    const conns = await rest(`platform_connections?company_id=eq.${o.company_id}&platform=eq.snapchat&status=eq.active&default_pixel_id=not.is.null&capi_mode=neq.off&select=*&order=connected_at.asc&limit=1`);
    const c = conns[0];
    if (!c) return reply(200, { skipped: "no Snapchat login with a pixel" });
    if (c.capi_mode === "attributed" && !o.sc_click_id) return reply(200, { skipped: "order has no Snapchat click id" });
    const digits = String(o.customer_phone || "").replace(/\D/g, "");
    const phone = digits.startsWith("00") ? digits.slice(2) : digits.startsWith("0") ? "234" + digits.slice(1) : digits;
    const names = String(o.customer_name || "").trim().toLowerCase().split(/\s+/).map((x) => x.replace(/[^\p{L}]/gu, "")).filter(Boolean);
    const low = (v) => String(v || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const ud = { country: [sha(String(o.customer_country || "ng").toLowerCase().slice(0, 2))], external_id: [sha(o.id)] };
    if (phone) ud.ph = [sha(phone)];
    if (o.customer_email) ud.em = [sha(String(o.customer_email).trim().toLowerCase())];
    if (names[0]) ud.fn = [sha(names[0])];
    if (names.length > 1) ud.ln = [sha(names.slice(1).join(""))];
    if (low(o.customer_city)) ud.ct = [sha(low(o.customer_city))];
    if (low(o.customer_state)) ud.st = [sha(low(o.customer_state))];
    if (b.ip) ud.client_ip_address = String(b.ip).split(",")[0].trim();
    if (b.ua) ud.client_user_agent = String(b.ua).slice(0, 400);
    if (o.sc_click_id) ud.sc_click_id = o.sc_click_id;
    if (o.sc_cookie) ud.sc_cookie1 = o.sc_cookie;
    const at = Date.parse(o.delivered_at || "") || Date.now();
    const when = Date.now() - at > 6 * 86400000 ? Date.now() : at; // Snapchat only takes events up to 7 days old
    const ev = { event_name: "PURCHASE", event_time: when, event_id: o.event_id || `order-${o.id}`, action_source: "WEB", event_source_url: String(b.event_source_url || "https://revoracrm.app/"),
      user_data: ud, custom_data: { currency: String(o.currency || "NGN").toUpperCase(), value: Number(o.order_value_naira || 0), order_id: String(o.id), content_name: o.product_name || undefined, num_items: String(o.quantity || 1) } };
    if (!ud.em && !ud.ph && !ud.sc_click_id) return reply(200, { skipped: "not enough customer details to match" });
    try {
      const token = await accessTokenFor(c.id);
      const r = await snapCapi(token, c.default_pixel_id, [ev]);
      if (!r.ok) throw new Error(String(r.body?.reason || r.body?.error || `HTTP ${r.http}`).slice(0, 250));
      await rest(`orders?id=eq.${o.id}`, { method: "PATCH", body: { snap_capi_sent_at: new Date().toISOString() } });
      await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", body: { capi_last_event_at: new Date().toISOString(), capi_last_status: "ok", capi_last_error: null, capi_sent_count: (c.capi_sent_count || 0) + 1 } });
      return reply(200, { sent: true });
    } catch (e) {
      const msg = String(e.message || e).slice(0, 250);
      await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", body: { capi_last_status: "error", capi_last_error: msg } }).catch(() => {});
      return reply(502, { error: msg });
    }
  },

  // Ads Manager lives on its own web address, so it cannot share the dashboard's login. This hands over a one-time code it swaps for its OWN session
  // (own refresh token): signing out or refreshing in one place never signs the other out. Nothing is emailed. Works for any signed-in person.
  async "/auth/handoff"(who) {
    const email = who?.email;
    if (!email) return reply(401, { error: "Sign in first." });
    const r = await fetch(`${SUPA}/auth/v1/admin/generate_link`, {
      method: "POST",
      headers: { apikey: SERVICE, ...(SERVICE.startsWith("eyJ") ? { Authorization: `Bearer ${SERVICE}` } : {}), "Content-Type": "application/json" },
      body: JSON.stringify({ type: "magiclink", email }),
    });
    const j = await r.json().catch(() => ({}));
    const hash = j.hashed_token || j.properties?.hashed_token;
    if (!r.ok || !hash) return reply(502, { error: "Could not open Ads Manager. Please try again." });
    return reply(200, { token_hash: hash });
  },

  // Ads Manager: every campaign, ad squad (shown as "ad set") and ad in ONE Snapchat ad account, with Meta-shaped numbers. Money stays in the account's own currency.
  async "/snap/manager"(who, b) {
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    const acct = (c.ad_accounts || []).find((x) => x.id === b.ad_account_id);
    if (!acct) return reply(400, { error: "That ad account is not on this Snapchat login." });
    const range = ["today", "yesterday", "last3", "last7", "last30", "lifetime"].includes(b.range) ? b.range : "last7";
    const key = `mgr|${acct.id}|${range}`;
    const hit = statsCache.get(key);
    if (hit && Date.now() - hit.at < 90000 && !b.fresh) return reply(200, hit.body);
    const token = await accessTokenFor(c.id);
    const tz = (await snapGet(`${ADS_API}/adaccounts/${acct.id}`, token).then((j) => j.adaccounts?.[0]?.adaccount?.timezone).catch(() => null)) || "UTC";
    const win = mgrWindow(range, tz);
    const [camps, squads, ads] = await Promise.all([
      snapList(`${ADS_API}/adaccounts/${acct.id}/campaigns`, token, "campaigns", "campaign"),
      snapList(`${ADS_API}/adaccounts/${acct.id}/adsquads`, token, "adsquads", "adsquad"),
      snapList(`${ADS_API}/adaccounts/${acct.id}/ads`, token, "ads", "ad"),
    ]);
    // Numbers per campaign, ad squad and ad: one account-level call each, falling back to fewer fields if this account cannot report some of them.
    const statsFor = async (breakdown) => {
      const call = (f, gran) => snapGet(`${ADS_API}/adaccounts/${acct.id}/stats?granularity=${gran}&breakdown=${breakdown}&fields=${f}&start_time=${encodeURIComponent(win.start)}&end_time=${encodeURIComponent(win.end)}`, token);
      try { return parseStats(await statsTiered((f) => call(f, "TOTAL"))); }
      catch (_) { try { return parseStats(await statsTiered((f) => call(f, "DAY"))); } catch (e) { return { error: String(e.message || e).slice(0, 200) }; } }
    };
    const [cs, ss, as] = await Promise.all([statsFor("campaign"), statsFor("adsquad"), statsFor("ad")]);
    const statsErr = [cs, ss, as].find((x) => x && x.error);
    const get = (mp, id) => (mp instanceof Map && mp.get(id)) || { spend: 0, impressions: 0, clicks: 0, reach: 0, purchases: 0, purchase_value: 0, add_to_cart: 0, page_views: 0, view_content: 0, sign_ups: 0 };
    const future = (t) => t && Date.parse(t) > Date.now();
    const adEff = (a) => {
      const rv = String(a.review_status || ""), st = String(a.status || "").toUpperCase();
      if (st !== "ACTIVE") return "PAUSED";
      if (REVIEW_BAD.test(rv)) return "DISAPPROVED";
      if (REVIEW_PENDING.test(rv)) return "PENDING_REVIEW";
      return "ACTIVE";
    };
    const adRows = ads.map((a) => {
      const sq = squads.find((x) => x.id === a.ad_squad_id);
      return mgrRow({ id: a.id, name: a.name, adset_id: a.ad_squad_id, campaign_id: sq?.campaign_id || null, status: String(a.status || "").toUpperCase(), effective_status: adEff(a), platform_status: { operation: a.status, secondary: [a.review_status, a.delivery_status].filter(Boolean).join(" · ") }, kind: "ad" }, get(as, a.id), sq?.optimization_goal);
    });
    const squadRows = squads.map((q) => {
      const kids = adRows.filter((a) => a.adset_id === q.id && a.status === "ACTIVE");
      let eff = String(q.status || "").toUpperCase() === "ACTIVE" ? (future(q.start_time) ? "SCHEDULED" : "ACTIVE") : "PAUSED";
      if (eff === "ACTIVE" && kids.length && kids.every((k) => k.effective_status === "PENDING_REVIEW")) eff = "PENDING_REVIEW";
      if (eff === "ACTIVE" && kids.length && kids.every((k) => k.effective_status === "DISAPPROVED")) eff = "DISAPPROVED";
      return mgrRow({ id: q.id, name: q.name, campaign_id: q.campaign_id, status: String(q.status || "").toUpperCase(), effective_status: eff, platform_status: { operation: q.status, secondary: [q.delivery_status].flat().filter(Boolean).join(" · ") }, daily_budget: q.daily_budget_micro ? r2(Number(q.daily_budget_micro) / 1e6) : null, start_time: q.start_time || null, kind: "adset" }, get(ss, q.id), q.optimization_goal);
    });
    const campRows = camps.map((k) => {
      const kids = squadRows.filter((q) => q.campaign_id === k.id && q.status === "ACTIVE");
      let eff = String(k.status || "").toUpperCase() === "ACTIVE" ? (future(k.start_time) ? "SCHEDULED" : "ACTIVE") : "PAUSED";
      if (eff === "ACTIVE" && kids.length) {
        if (kids.every((q) => q.effective_status === "PENDING_REVIEW")) eff = "PENDING_REVIEW";
        else if (kids.every((q) => q.effective_status === "DISAPPROVED")) eff = "DISAPPROVED";
        else if (kids.every((q) => q.effective_status === "SCHEDULED")) eff = "SCHEDULED";
      }
      const sqs = squadRows.filter((q) => q.campaign_id === k.id);
      const budget = k.daily_budget_micro ? r2(Number(k.daily_budget_micro) / 1e6) : (kids.length ? r2(kids.reduce((x, q) => x + (q.daily_budget || 0), 0)) : null);
      return mgrRow({ id: k.id, name: k.name, objective: k.objective || null, status: String(k.status || "").toUpperCase(), effective_status: eff, platform_status: { operation: k.status, secondary: [k.delivery_status].flat().filter(Boolean).join(" · ") }, daily_budget: budget, start_time: k.start_time || null, kind: "campaign" }, get(cs, k.id), sqs[0]?.optimization_goal);
    });
    // Account trend by day (up to 30 days), for the Overview chart.
    let daily = [];
    try {
      const dwin = range === "lifetime" ? mgrWindow("last30", tz) : win;
      const dj = await statsTiered((f) => snapGet(`${ADS_API}/adaccounts/${acct.id}/stats?granularity=DAY&fields=${f}&start_time=${encodeURIComponent(dwin.start)}&end_time=${encodeURIComponent(dwin.end)}`, token));
      for (const d of (dj.timeseries_stats || [])[0]?.timeseries_stat?.timeseries || []) {
        const st = d.stats || {};
        daily.push({ day: dayLabel(d.start_time, tz), spend: r2((st.spend || 0) / 1e6), results: st.conversion_purchases || 0, reach: st.uniques || 0, page_views: st.conversion_page_views || 0, roas: (st.spend || 0) > 0 && (st.conversion_purchases_value || 0) > 0 ? r2(st.conversion_purchases_value / st.spend) : 0 });
      }
    } catch (_) { daily = []; }
    const body = { ok: true, range, currency: acct.currency, timezone: tz, account: { id: acct.id, name: acct.name }, campaigns: campRows, adsets: squadRows, ads: adRows, daily,
      ...(statsErr ? { stats_error: statsErr.error } : {}), note: "Snapchat can take a few hours to report conversions. A purchase counts when Snapchat can match it to an ad click or view." };
    statsCache.set(key, { at: Date.now(), body });
    return reply(200, body);
  },

  // Switch a Snapchat campaign, ad squad or ad on or off. Reads the item first and sends it back with only the status changed.
  async "/snap/status"(who, b) {
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    const acct = (c.ad_accounts || []).find((x) => x.id === b.ad_account_id);
    if (!acct) return reply(400, { error: "That ad account is not on this Snapchat login." });
    const level = { campaign: "campaign", adset: "adsquad", adsquad: "adsquad", ad: "ad" }[b.level];
    const status = String(b.status || "").toUpperCase();
    if (!level || !["ACTIVE", "PAUSED"].includes(status) || !/^[0-9a-f-]{36}$/i.test(String(b.object_id || ""))) return reply(400, { error: "Say which item to switch, and whether to turn it on or off." });
    const token = await accessTokenFor(c.id);
    const list = level === "campaign" ? `${ADS_API}/adaccounts/${acct.id}/campaigns` : level === "adsquad" ? `${ADS_API}/adaccounts/${acct.id}/adsquads` : `${ADS_API}/adaccounts/${acct.id}/ads`;
    const items = await snapList(list, token, level + "s", level); // only items inside this ad account can be changed
    const item = items.find((x) => x.id === b.object_id);
    if (!item) return reply(404, { error: "That item was not found in this ad account." });
    if (String(item.status || "").toUpperCase() === status) return reply(200, { ok: true, status, unchanged: true });
    const drop = ["created_at", "updated_at", "delivery_status", "creation_state", "targeting_reach_status", "review_status", "review_status_details", "forced_view_eligibility"];
    const next = { ...item, status }; for (const k of drop) delete next[k];
    const url = level === "campaign" ? `${ADS_API}/adaccounts/${acct.id}/campaigns` : level === "adsquad" ? `${ADS_API}/campaigns/${item.campaign_id}/adsquads` : `${ADS_API}/adsquads/${item.ad_squad_id}/ads`;
    await snapSend("PUT", url, token, level + "s", { [level + "s"]: [next] });
    for (const k of [...statsCache.keys()]) if (k.startsWith(`mgr|${acct.id}|`)) statsCache.delete(k);
    if (level === "campaign") rest(`platform_campaigns?external_campaign_id=eq.${item.id}&company_id=eq.${who.companyId}`, { method: "PATCH", body: { status: status === "ACTIVE" ? "active" : "paused" } }).catch(() => {});
    return reply(200, { ok: true, status });
  },

  // ---- TikTok ----
  async "/tiktok/start"(who) {
    if (!TT_ID || !TT_SECRET) return reply(500, { error: "TikTok is not switched on yet." });
    const state = crypto.randomBytes(24).toString("hex");
    await rest("platform_oauth_states", { method: "POST", body: { state, company_id: who.companyId, user_id: who.userId, platform: "tiktok", redirect_uri: TT_REDIRECT } });
    const q = new URLSearchParams({ app_id: TT_ID, redirect_uri: TT_REDIRECT, state });
    return reply(200, { url: `${TT_AUTH}?${q}` });
  },

  // Like /snap/callback: no Revora login here, because the person may come back in a different browser. The one-time state saved in
  // /tiktok/start is the proof (unguessable, single use, 15 minutes, tied to the person). TikTok sends the code as auth_code.
  async "/tiktok/callback"(_none, b) {
    const code = String(b.auth_code || b.code || ""), state = String(b.state || "");
    if (!code || !/^[0-9a-f]{48}$/.test(state)) return reply(400, { error: "That TikTok login link is not valid. Start again." });
    const s = (await rest(`platform_oauth_states?state=eq.${state}&platform=eq.tiktok&select=*&limit=1`))[0];
    if (s) await rest(`platform_oauth_states?state=eq.${state}`, { method: "DELETE" }); // single use
    if (!s || Date.now() - new Date(s.created_at).getTime() > 15 * 60000) return reply(400, { error: "That TikTok login expired. Start again." });
    const p = (await rest(`profiles?id=eq.${s.user_id}&select=company_id,role&limit=1`))[0];
    if (!p || p.company_id !== s.company_id || !ALLOWED_ROLES.includes(p.role)) return reply(403, { error: "This login is not allowed to connect ad platforms." });
    const who = { userId: s.user_id, companyId: s.company_id, role: p.role };
    const tj = await ttCall("POST", "/oauth2/access_token/", null, { body: { app_id: TT_ID, secret: TT_SECRET, auth_code: code } });
    if (!tj.access_token) return reply(502, { error: "TikTok did not give a login. Start again." });
    const conn = await ttSaveConnection(who, tj);
    // Only counts go back: this route has no Revora login, so it never returns account details.
    return reply(200, { ok: true, accounts: (conn.ad_accounts || []).length });
  },

  async "/tiktok/refresh"(who, b) {
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    try {
      const token = await ttTokenFor(c.id);
      const adAccounts = await ttReadAccounts(token);
      const profiles = await ttEnrich(token, adAccounts);
      const upd = (await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", prefer: "return=representation", body: { ...ttDefaults(c, adAccounts, profiles), ad_accounts: adAccounts, profiles, status: "active", last_synced_at: new Date().toISOString(), last_error: null } }))[0];
      return reply(200, { connection: upd });
    } catch (e) {
      await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", body: { ...(loginLost(e) ? { status: "error" } : {}), last_error: String(e.message || e).slice(0, 300) } }).catch(() => {});
      return reply(502, { error: String(e.message || e) });
    }
  },

  // The person changes which profile and pixel Revora uses for one TikTok ad account (Settings > Pages and datasets).
  async "/tiktok/defaults"(who, b) {
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    const a = (c.ad_accounts || []).find((x) => String(x.id) === String(b.ad_account_id));
    if (!a) return reply(400, { error: "That ad account is not on this TikTok login." });
    const upd = { default_ad_account_id: a.id };
    if (b.profile_id !== undefined) {
      if (b.profile_id && !(c.profiles || []).some((p) => p.id === b.profile_id && String(p.org_id) === String(a.id))) return reply(400, { error: "That profile does not belong to this ad account." });
      upd.default_profile_id = b.profile_id || null;
    }
    if (b.pixel_id !== undefined) {
      if (b.pixel_id && !(a.pixels || []).some((x) => x.id === b.pixel_id)) return reply(400, { error: "That pixel does not belong to this ad account." });
      upd.default_pixel_id = b.pixel_id || null;
    }
    const saved = (await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", prefer: "return=representation", body: upd }))[0];
    return reply(200, { connection: saved });
  },

  // A purchase from the server to TikTok (Events API), so TikTok can count it even when the browser pixel is blocked. Called by the orders trigger in the
  // database (server key) when an order is placed, or delivered for sites set to "paid" tracking. Never blocks an order. Sent once per order.
  async "/tiktok/event"(who, b) {
    if (who.internal !== true && who.server !== true) return reply(403, { error: "Not allowed." });
    const oid = String(b.order_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(oid)) return reply(400, { error: "order_id is required." });
    const o = (await rest(`orders?id=eq.${oid}&select=id,company_id,site_id,event_id,customer_name,customer_phone,customer_email,order_value_naira,currency,product_name,quantity,delivered_at,tt_capi_sent_at&limit=1`))[0];
    if (!o) return reply(404, { error: "Order not found." });
    if (o.tt_capi_sent_at) return reply(200, { skipped: "already sent" });
    const when = b.when === "delivered" ? "delivered" : "placed";
    const site = o.site_id ? (await rest(`sites?id=eq.${o.site_id}&select=purchase_event&limit=1`))[0] : null;
    const pe = site && site.purchase_event;
    if (pe === "none" || (pe === "paid") !== (when === "delivered")) return reply(200, { skipped: "this site sends purchases at a different moment" });
    const c = (await rest(`platform_connections?company_id=eq.${o.company_id}&platform=eq.tiktok&status=eq.active&default_pixel_id=not.is.null&capi_mode=neq.off&select=*&order=connected_at.desc&limit=1`))[0];
    if (!c) return reply(200, { skipped: "no TikTok login with a pixel" });
    const px = (c.ad_accounts || []).flatMap((a) => a.pixels || []).find((x) => x.id === c.default_pixel_id);
    if (!px || !px.code) return reply(200, { skipped: "TikTok pixel code not saved yet" });
    const digits = String(o.customer_phone || "").replace(/\D/g, "");
    const phone = digits.startsWith("00") ? digits.slice(2) : digits.startsWith("0") ? "234" + digits.slice(1) : digits;
    const user = { external_id: sha(o.id) };
    if (phone) user.phone_number = sha("+" + phone);
    if (o.customer_email) user.email = sha(String(o.customer_email).trim().toLowerCase());
    if (b.ip) user.ip = String(b.ip).split(",")[0].trim();
    if (b.ua) user.user_agent = String(b.ua).slice(0, 400);
    if (!user.email && !user.phone_number) return reply(200, { skipped: "not enough customer details to match" });
    const at = Date.parse(o.delivered_at || "") || Date.now();
    const ev = { event: "CompletePayment", event_time: Math.floor((Date.now() - at > 6 * 86400000 ? Date.now() : at) / 1000), event_id: o.event_id || `order-${o.id}`, user,
      properties: { currency: String(o.currency || "NGN").toUpperCase(), value: Number(o.order_value_naira || 0), content_type: "product", contents: [{ content_id: String(o.id), content_name: o.product_name || "Order", quantity: Number(o.quantity || 1), price: Number(o.order_value_naira || 0) }], order_id: String(o.id) },
      page: { url: String(b.event_source_url || "https://revoracrm.app/") } };
    try {
      await ttCall("POST", "/event/track/", await ttTokenFor(c.id), { body: { event_source: "web", event_source_id: px.code, data: [ev] } });
      await rest(`orders?id=eq.${o.id}`, { method: "PATCH", body: { tt_capi_sent_at: new Date().toISOString() } });
      await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", body: { capi_last_event_at: new Date().toISOString(), capi_last_status: "ok", capi_last_error: null, capi_sent_count: (c.capi_sent_count || 0) + 1 } });
      return reply(200, { sent: true });
    } catch (e) {
      const msg = String(e.message || e).slice(0, 250);
      await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", body: { capi_last_status: "error", capi_last_error: msg } }).catch(() => {});
      return reply(502, { error: msg });
    }
  },

  // Build machine only. Sends ONE clearly fake purchase to TikTok's Test Events (needs the test code shown in TikTok Events Manager), to check the
  // connection and the event format without touching real data. With action "validate" nothing is sent.
  async "/tiktok/capi_test"(who, b) {
    if (who.internal !== true) return reply(403, { error: "Not allowed." });
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    const px = (c.ad_accounts || []).flatMap((a) => a.pixels || []).find((x) => x.id === (b.pixel_id || c.default_pixel_id));
    if (!px || !px.code) return reply(400, { error: "No saved TikTok pixel code on this connection." });
    const ev = { event: "CompletePayment", event_time: Math.floor(Date.now() / 1000), event_id: "revora-test-" + Date.now(), user: { email: sha("revora-test@example.com"), external_id: sha("revora-test") },
      properties: { currency: "NGN", value: 1000, content_type: "product", contents: [{ content_id: "revora-test", content_name: "Revora test order", quantity: 1, price: 1000 }] }, page: { url: "https://revoracrm.app/" } };
    const body = { event_source: "web", event_source_id: px.code, data: [ev], ...(b.test_code ? { test_event_code: String(b.test_code) } : {}) };
    try { return reply(200, { pixel: px.name, test_code_used: !!b.test_code, tiktok: await ttCall("POST", "/event/track/", await ttTokenFor(c.id), { body }) }); }
    catch (e) { return reply(200, { pixel: px.name, error: String(e.message || e).slice(0, 300) }); }
  },

  // Ads Manager data for one TikTok ad account: campaigns, ad groups and ads with their numbers, plus a daily trend. Same shape as /snap/manager,
  // so the same table shows it. TikTok reports money in the ad account's own currency (not micro units).
  async "/tiktok/manager"(who, b) {
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    const acct = (c.ad_accounts || []).find((x) => x.id === String(b.ad_account_id));
    if (!acct) return reply(400, { error: "That ad account is not on this TikTok login." });
    const range = ["today", "yesterday", "last3", "last7", "last30", "lifetime"].includes(b.range) ? b.range : "last7";
    const key = `ttmgr|${acct.id}|${range}`;
    const hit = statsCache.get(key);
    if (hit && Date.now() - hit.at < 90000 && !b.fresh) return reply(200, hit.body);
    const token = await ttTokenFor(c.id);
    const tz = acct.timezone || "UTC";
    const dstr = (back) => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(Date.now() - back * 86400000)); } catch (_) { return new Date(Date.now() - back * 86400000).toISOString().slice(0, 10); } };
    const days = { today: 1, yesterday: 1, last3: 3, last7: 7, last30: 30, lifetime: 90 }[range] || 7;
    const end = range === "yesterday" ? dstr(1) : dstr(0), start = range === "today" ? dstr(0) : range === "yesterday" ? dstr(1) : dstr(days - 1);
    const advertiser_id = acct.id;
    const list = async (path, fields) => {
      const out = [];
      for (let page = 1; page <= 5; page++) {
        const d = await ttCall("GET", path, token, { query: { advertiser_id, page, page_size: 200, fields } });
        out.push(...(d.list || []));
        if (!d.page_info || page >= (d.page_info.total_page || 1)) break;
      }
      return out;
    };
    const [camps, groups, ads] = await Promise.all([
      list("/campaign/get/", ["campaign_id", "campaign_name", "objective_type", "operation_status", "secondary_status", "budget_mode", "budget", "create_time"]),
      list("/adgroup/get/", ["adgroup_id", "adgroup_name", "campaign_id", "operation_status", "secondary_status", "budget_mode", "budget", "optimization_goal", "schedule_start_time"]),
      list("/ad/get/", ["ad_id", "ad_name", "adgroup_id", "campaign_id", "operation_status", "secondary_status"]),
    ]);
    const TIERS = [
      // plus video watching, likes, comments and shares; if TikTok does not accept one of these names the call falls back to the set below
      ["spend", "impressions", "clicks", "reach", "complete_payment", "total_landing_page_view", "complete_payment_roas", "total_add_to_cart", "video_play_actions", "video_watched_6s", "video_views_p25", "video_views_p50", "video_views_p75", "video_views_p100", "likes", "comments", "shares"],
      ["spend", "impressions", "clicks", "reach", "complete_payment", "total_landing_page_view", "complete_payment_roas", "total_add_to_cart"],
      ["spend", "impressions", "clicks", "reach", "complete_payment", "total_landing_page_view"],
      ["spend", "impressions", "clicks", "reach"],
    ];
    let statsError = "";
    const report = async (level, dim) => {
      let lastErr = null;
      for (const metrics of TIERS) {
        try {
          const d = await ttCall("GET", "/report/integrated/get/", token, { query: { advertiser_id, report_type: "BASIC", data_level: level, dimensions: [dim], start_date: start, end_date: end, page_size: 1000, metrics } });
          const mp = new Map();
          for (const r of d.list || []) {
            const m = r.metrics || {}, n = (k) => Number(m[k]) || 0, spend = n("spend");
            mp.set(String((r.dimensions || {})[dim]), { spend, impressions: n("impressions"), reach: n("reach"), clicks: n("clicks"), purchases: n("complete_payment"), purchase_value: n("complete_payment_roas") * spend, add_to_cart: n("total_add_to_cart"), page_views: n("total_landing_page_view"), view_content: 0, sign_ups: 0,
              video_plays: n("video_play_actions"), video_thruplays: n("video_watched_6s"), video_p25: n("video_views_p25"), video_p50: n("video_views_p50"), video_p75: n("video_views_p75"), video_p100: n("video_views_p100"), reactions: n("likes"), comments: n("comments"), shares: n("shares") });
          }
          return mp;
        } catch (e) { lastErr = e; }
      }
      statsError = String(lastErr && lastErr.message || "").slice(0, 200);
      return new Map();
    };
    const [cs, gs, as] = await Promise.all([report("AUCTION_CAMPAIGN", "campaign_id"), report("AUCTION_ADGROUP", "adgroup_id"), report("AUCTION_AD", "ad_id")]);
    const zero = { spend: 0, impressions: 0, reach: 0, clicks: 0, purchases: 0, purchase_value: 0, add_to_cart: 0, page_views: 0, view_content: 0, sign_ups: 0 };
    const eff = (op, sec) => { const t = String(sec || ""); if (op !== "ENABLE" || /DISABLE|DELETE/.test(t)) return "PAUSED"; if (/AUDIT|IN_PROCESS/.test(t) && !/NOT_/.test(t)) return "PENDING_REVIEW"; if (/REJECT|DENIED/.test(t)) return "DISAPPROVED"; if (/EXCEED/.test(t)) return "OUT_OF_FUNDS"; if (/NOT_START/.test(t)) return "SCHEDULED"; return "ACTIVE"; };
    const adRows = ads.map((a) => mgrRow({ id: String(a.ad_id), name: a.ad_name, adset_id: String(a.adgroup_id), campaign_id: String(a.campaign_id), status: a.operation_status === "ENABLE" ? "ACTIVE" : "PAUSED", effective_status: eff(a.operation_status, a.secondary_status), platform_status: { operation: a.operation_status, secondary: a.secondary_status }, shown: ttShown("ad", a.operation_status, a.secondary_status, { tz }), kind: "ad" }, as.get(String(a.ad_id)) || zero, "PURCHASE"));
    const groupRows = groups.map((g) => mgrRow({ id: String(g.adgroup_id), name: g.adgroup_name, campaign_id: String(g.campaign_id), status: g.operation_status === "ENABLE" ? "ACTIVE" : "PAUSED", effective_status: eff(g.operation_status, g.secondary_status), platform_status: { operation: g.operation_status, secondary: g.secondary_status }, shown: ttShown("adgroup", g.operation_status, g.secondary_status, { tz, start: g.schedule_start_time ? new Date(String(g.schedule_start_time).replace(" ", "T") + "Z").toISOString() : null }), daily_budget: g.budget_mode === "BUDGET_MODE_DAY" && g.budget ? Number(g.budget) : null, start_time: g.schedule_start_time ? new Date(String(g.schedule_start_time).replace(" ", "T") + "Z").toISOString() : null, kind: "adset" }, gs.get(String(g.adgroup_id)) || zero, "PURCHASE"));
    const campRows = camps.map((k) => mgrRow({ id: String(k.campaign_id), name: k.campaign_name, objective: k.objective_type || null, status: k.operation_status === "ENABLE" ? "ACTIVE" : "PAUSED", effective_status: eff(k.operation_status, k.secondary_status), platform_status: { operation: k.operation_status, secondary: k.secondary_status }, shown: ttCampShown(k, groupRows), daily_budget: k.budget_mode !== "BUDGET_MODE_INFINITE" && k.budget ? Number(k.budget) : (groupRows.filter((g) => g.campaign_id === String(k.campaign_id) && g.daily_budget).reduce((x, g) => x + g.daily_budget, 0) || null), kind: "campaign" }, cs.get(String(k.campaign_id)) || zero, "PURCHASE"));
    let daily = [];
    try {
      const dstart = range === "lifetime" || days > 30 ? dstr(29) : start;
      const d = await ttCall("GET", "/report/integrated/get/", token, { query: { advertiser_id, report_type: "BASIC", data_level: "AUCTION_ADVERTISER", dimensions: ["stat_time_day"], start_date: dstart, end_date: end, page_size: 100, metrics: ["spend", "reach", "complete_payment", "total_landing_page_view"] } });
      daily = (d.list || []).map((r) => { const m = r.metrics || {}, sp = Number(m.spend) || 0; return { day: String((r.dimensions || {}).stat_time_day || "").slice(0, 10), spend: r2(sp), results: Number(m.complete_payment) || 0, reach: Number(m.reach) || 0, page_views: Number(m.total_landing_page_view) || 0, roas: 0 }; }).sort((x, y) => (x.day < y.day ? -1 : 1));
    } catch (_) { daily = []; }
    // Only a prepaid account with an empty balance is worth a warning. Card accounts show zero while ads run normally.
    const bal0 = acct.balance || {};
    const prepaid = Number(bal0.cash) > 0 || Number(bal0.grant) > 0 || !!bal0.first_recharge_time || !!bal0.latest_recharge_time;
    const funds = prepaid && Number(bal0.available) === 0;
    const anySpend = campRows.some((r) => r.spend > 0);
    const body = { ok: true, range, currency: acct.currency, timezone: tz, account: { id: acct.id, name: acct.name }, campaigns: campRows, adsets: groupRows, ads: adRows, daily,
      ...(statsError ? { stats_error: statsError } : {}), note: !anySpend && range !== "lifetime" && campRows.length ? "No TikTok spend in this period. Pick Lifetime to see your older campaigns." + (funds ? " This prepaid account has no balance left, so TikTok will not show ads until you top it up in TikTok Ads Manager (Billing)." : "") : funds ? "This prepaid TikTok account has no balance left, so TikTok will not show ads until you top it up in TikTok Ads Manager (Billing)." : "TikTok can take a few hours to report purchases. They count when TikTok can match them to an ad view or click." };
    statsCache.set(key, { at: Date.now(), body });
    return reply(200, body);
  },

  // Switch a TikTok campaign, ad group or ad on or off. Only items inside this ad account can be changed.
  async "/tiktok/status"(who, b) {
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    const acct = (c.ad_accounts || []).find((x) => x.id === String(b.ad_account_id));
    if (!acct) return reply(400, { error: "That ad account is not on this TikTok login." });
    const lv = { campaign: ["/campaign/status/update/", "campaign_ids"], adset: ["/adgroup/status/update/", "adgroup_ids"], adgroup: ["/adgroup/status/update/", "adgroup_ids"], ad: ["/ad/status/update/", "ad_ids"] }[b.level];
    const status = String(b.status || "").toUpperCase();
    if (!lv || !["ACTIVE", "PAUSED"].includes(status) || !/^\d{5,25}$/.test(String(b.object_id || ""))) return reply(400, { error: "Say which item to switch, and whether to turn it on or off." });
    const token = await ttTokenFor(c.id);
    try { await ttCall("POST", lv[0], token, { body: { advertiser_id: acct.id, [lv[1]]: [String(b.object_id)], operation_status: status === "ACTIVE" ? "ENABLE" : "DISABLE" } }); }
    catch (e) {
      if (/Smart\+/i.test(String(e.message))) return reply(400, { error: "TikTok does not let you switch a single ad inside a Smart+ campaign. Switch the whole campaign or its ad group instead." });
      throw e;
    }
    statsCache.clear();
    return reply(200, { ok: true, status });
  },

  // Build-machine only. Proves Revora can build on TikTok without spending: makes ONE campaign that is switched off (TikTok never delivers a switched-off
  // campaign) or, with action "delete", removes the campaign it made. Stage "adgroup" also tries a switched-off ad group under it, to learn what TikTok
  // wants. Nothing here can run an ad or use money. The campaign name always starts with "Revora test".
  async "/tiktok/test_campaign"(who, b) {
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    const token = await ttTokenFor(c.id);
    const acct = (c.ad_accounts || []).find((a) => a.id === String(b.advertiser_id || c.default_ad_account_id));
    if (!acct) return reply(404, { error: "That ad account is not on this connection." });
    const advertiser_id = acct.id;
    const step = async (label, fn) => { try { return { step: label, ok: true, data: await fn() }; } catch (e) { return { step: label, ok: false, error: String(e.message || e).slice(0, 300) }; } };
    if (b.action === "delete") {
      const ids = (Array.isArray(b.campaign_ids) ? b.campaign_ids : [b.campaign_id]).map(String).filter(Boolean);
      const mine = (await ttCall("GET", "/campaign/get/", token, { query: { advertiser_id, filtering: { campaign_ids: ids }, fields: ["campaign_id", "campaign_name"] } })).list || [];
      const ok = mine.filter((x) => /^Revora test/.test(x.campaign_name || "")).map((x) => String(x.campaign_id));
      if (!ok.length) return reply(200, { ok: true, deleted: [], note: "Nothing named Revora test was found for those ids." });
      return reply(200, await step("delete", () => ttCall("POST", "/campaign/status/update/", token, { body: { advertiser_id, campaign_ids: ok, operation_status: "DELETE" } })));
    }
    const out = [];
    const camp = await step("campaign", async () => {
      const r = await ttCall("POST", "/campaign/create/", token, { body: { advertiser_id, campaign_name: "Revora test (switched off)", objective_type: "WEB_CONVERSIONS", budget_mode: "BUDGET_MODE_INFINITE", operation_status: "DISABLE" } });
      return { campaign_id: String(r.campaign_id || ""), ...r };
    });
    out.push(camp);
    if (camp.ok && b.stage === "adgroup") {
      const pixel = (acct.pixels || []).find((x) => x.id === c.default_pixel_id) || (acct.pixels || [])[0];
      const regions = await step("regions", async () => (await ttCall("GET", "/tool/region/", token, { query: { advertiser_id, placements: ["PLACEMENT_TIKTOK"], objective_type: "WEB_CONVERSIONS" } })).region_info || []);
      out.push({ step: "regions", ok: regions.ok, nigeria: regions.ok ? (regions.data || []).filter((r) => /nigeria/i.test(r.name || "")).slice(0, 3) : undefined, error: regions.error });
      const ng = regions.ok ? (regions.data || []).find((r) => /^nigeria$/i.test(r.name || "") || r.location_id === "2328926") : null;
      const start = new Date(Date.now() + 86400000).toISOString().replace("T", " ").slice(0, 19);
      out.push(await step("adgroup", () => ttCall("POST", "/adgroup/create/", token, { body: {
        advertiser_id, campaign_id: camp.data.campaign_id, adgroup_name: "Revora test ad group (switched off)", promotion_type: "WEBSITE", placement_type: "PLACEMENT_TYPE_NORMAL",
        placements: ["PLACEMENT_TIKTOK"], location_ids: [ng ? ng.location_id : "2328926"], budget_mode: "BUDGET_MODE_DAY", budget: Number(b.budget) || 5000,
        schedule_type: "SCHEDULE_FROM_NOW", schedule_start_time: start, optimization_goal: "CONVERT", pixel_id: pixel ? pixel.id : undefined, optimization_event: "SHOPPING",
        billing_event: "OCPM", bid_type: "BID_TYPE_NO_BID", pacing: "PACING_MODE_SMOOTH", operation_status: "DISABLE",
      } })));
    }
    return reply(200, { ok: out.every((x) => x.ok !== false), advertiser: { id: advertiser_id, name: acct.name }, results: out });
  },

  // Build-machine only, read-only. Pulls the campaigns, ad groups, ads and a daily campaign report (last 90 days) from each ad account, so we can see
  // exactly what TikTok gives for ads that already ran and design the results table from real rows. Nothing is changed.
  async "/tiktok/sample"(who, b) {
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    const token = await ttTokenFor(c.id);
    const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
    const get = async (path, query) => { try { return { ok: true, data: await ttCall("GET", path, token, { query }) }; } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 250) }; } };
    const out = [];
    for (const a of c.ad_accounts || []) {
      const advertiser_id = a.id;
      const rep = (level, dims, extra = {}) => get("/report/integrated/get/", { advertiser_id, report_type: "BASIC", data_level: level, dimensions: dims, start_date: day(90), end_date: day(0), page_size: 20, metrics: ["spend", "impressions", "clicks", "ctr", "cpc", "cpm", "reach", "frequency", "conversion", "cost_per_conversion", "result", "cost_per_result", "total_purchase", "total_landing_page_view", "video_play_actions", "video_views_p25", "video_views_p100", "complete_payment", "cost_per_complete_payment", "total_complete_payment_rate"], ...extra });
      out.push({
        id: advertiser_id, name: a.name,
        campaigns: await get("/campaign/get/", { advertiser_id, page_size: 20, fields: ["campaign_id", "campaign_name", "objective_type", "operation_status", "secondary_status", "budget_mode", "budget", "create_time"] }),
        adgroups: await get("/adgroup/get/", { advertiser_id, page_size: 20, fields: ["adgroup_id", "adgroup_name", "campaign_id", "operation_status", "secondary_status", "budget_mode", "budget", "optimization_goal", "pixel_id", "schedule_start_time", "location_ids"] }),
        ads: await get("/ad/get/", { advertiser_id, page_size: 20, fields: ["ad_id", "ad_name", "adgroup_id", "campaign_id", "operation_status", "secondary_status", "identity_id", "landing_page_url", "call_to_action", "video_id", "image_ids"] }),
        daily_by_campaign: await rep("AUCTION_CAMPAIGN", ["campaign_id", "stat_time_day"]),
        total_by_campaign: await rep("AUCTION_CAMPAIGN", ["campaign_id"], { start_date: day(365) }),
      });
    }
    return reply(200, { ok: true, accounts: out });
  },

  // Read-only check of what the saved TikTok login can reach, per ad account: details and balance, pixels, identities (the page a TikTok ad runs as),
  // campaigns, last 7 days of results, media library, audiences and the Business Center assets. Nothing is created or changed.
  // Each lookup reports its own answer from TikTok, so one missing permission shows up clearly. Never returns tokens.
  async "/tiktok/inspect"(who, b) {
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    const token = await ttTokenFor(c.id);
    const shape = (d) => { const j = JSON.stringify(d); return { keys: Object.keys(d || {}), sample: j.length > 700 ? j.slice(0, 700) + "…" : j }; };
    const probe = async (path, query) => { try { return { ok: true, ...shape(await ttCall("GET", path, token, { query })) }; } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 220) }; } };
    const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
    const out = [];
    for (const a of c.ad_accounts || []) {
      const advertiser_id = a.id;
      const infoQuery = { advertiser_ids: [advertiser_id], fields: ["advertiser_id", "name", "status", "currency", "timezone", "balance", "role", "company", "industry", "owner_bc_id", "rejection_reason", "create_time", "advertiser_account_type"] };
      const info = await probe("/advertiser/info/", infoQuery);
      let bcId = ""; try { bcId = String(((await ttCall("GET", "/advertiser/info/", token, { query: infoQuery })).list || [])[0]?.owner_bc_id || ""); } catch (_) { /* no business center on this ad account */ }
      out.push({
        id: advertiser_id, name: a.name, currency: a.currency, info, owner_bc_id: bcId || null,
        balance: await probe("/advertiser/balance/get/", bcId ? { bc_id: bcId, advertiser_ids: [advertiser_id] } : { advertiser_ids: [advertiser_id] }),
        pixels: await probe("/pixel/list/", { advertiser_id, page_size: 20 }),
        identities: await probe("/identity/get/", { advertiser_id, page_size: 20 }),
        campaigns: await probe("/campaign/get/", { advertiser_id, page_size: 10, fields: ["campaign_id", "campaign_name", "objective_type", "operation_status", "budget"] }),
        results_7d: await probe("/report/integrated/get/", { advertiser_id, report_type: "BASIC", data_level: "AUCTION_ADVERTISER", dimensions: ["advertiser_id"], metrics: ["spend", "impressions", "clicks", "conversion", "cost_per_conversion"], start_date: day(7), end_date: day(0) }),
        videos: await probe("/file/video/ad/search/", { advertiser_id, page_size: 5 }),
        images: await probe("/file/image/ad/search/", { advertiser_id, page_size: 5 }),
        audiences: await probe("/dmp/custom_audience/list/", { advertiser_id, page_size: 5 }),
        regions: await probe("/tool/region/", { advertiser_id, placement_type: "PLACEMENT_TYPE_NORMAL", objective_type: "WEB_CONVERSIONS", level_range: "TO_COUNTRY" }),
      });
    }
    const bcs = await probe("/bc/get/", {});
    const bcAssets = [];
    for (const x of out) if (x.owner_bc_id && !bcAssets.some((y) => y.bc_id === x.owner_bc_id)) {
      bcAssets.push({ bc_id: x.owner_bc_id,
        advertisers: await probe("/bc/asset/get/", { bc_id: x.owner_bc_id, asset_type: "ADVERTISER", page_size: 20 }),
        pixels: await probe("/bc/asset/get/", { bc_id: x.owner_bc_id, asset_type: "PIXEL", page_size: 20 }),
        members: await probe("/bc/member/get/", { bc_id: x.owner_bc_id, page_size: 10 }) });
    }
    return reply(200, { ok: true, scopes: c.scopes, accounts: out, business_centers: bcs, bc_assets: bcAssets });
  },

  async "/tiktok/disconnect"(who, b) {
    const c = await ownConnection(who, b.connection_id, "tiktok");
    if (!c) return reply(404, { error: "Connection not found." });
    // Tell TikTok too, so Revora's access is really removed (best effort: the local row goes either way).
    try { await ttCall("POST", "/oauth2/revoke_token/", null, { body: { app_id: TT_ID, secret: TT_SECRET, access_token: await ttTokenFor(c.id) } }); } catch (_) { /* already revoked or not reachable */ }
    await rest(`platform_connections?id=eq.${c.id}`, { method: "DELETE" }); // tokens go with it
    return reply(200, { ok: true });
  },

  async "/snap/disconnect"(who, b) {
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    await rest(`platform_connections?id=eq.${c.id}`, { method: "DELETE" }); // tokens go with it
    return reply(200, { ok: true });
  },
};

// Routes kept in their own small files (each gets the helpers it needs from here)
Object.assign(routes, require("./tiktok-launch")({ ttCall, ttTokenFor, ownConnection, reply, rest }));
Object.assign(routes, require("./reach")({ ttCall, ttTokenFor, ownConnection, reply, accessTokenFor, ADS_API }));

exports.handler = async (event) => {
  try {
    // A direct invoke (not through the Function URL) can only come from an AWS-signed caller. Used for read-only checks from the build machine.
    if (event && event._internal === true && !event.requestContext && (event.path === "/snap/inspect" || event.path === "/snap/launch" || event.path === "/snap/cleanup" || event.path === "/snap/capi_test" || event.path === "/snap/refresh" || event.path === "/snap/stats" || event.path === "/snap/preview" || event.path === "/tiktok/inspect" || event.path === "/snap/manager" || event.path === "/tiktok/manager" || event.path === "/tiktok/capi_test" || event.path === "/tiktok/event" || event.path === "/tiktok/test_campaign" || event.path === "/tiktok/launch" || event.path === "/tiktok/refresh" || event.path === "/tiktok/sample" || event.path === "/snap/reach" || event.path === "/tiktok/reach")) {
      const c = (await rest(`platform_connections?id=eq.${String(event.body?.connection_id || "").replace(/[^0-9a-f-]/gi, "")}&select=company_id&limit=1`))[0];
      if (!c) return reply(404, { error: "Connection not found." });
      return await routes[event.path]({ companyId: c.company_id, internal: true }, event.body);
    }
    if ((event.requestContext?.http?.method || "POST") !== "POST") return reply(405, { error: "POST only." });
    const path = (event.rawPath || "/").replace(/\/+$/, "") || "/";
    const fn = routes[path];
    if (!fn) return reply(404, { error: "Unknown route." });
    const given = String(event.headers?.["x-internal-key"] || event.headers?.["X-Internal-Key"] || "");
    const isServer = (path === "/snap/event" || path === "/snap/launch" || path === "/tiktok/event") && await serverKeyOk(given);
    let sbody = {}; if (isServer) { try { sbody = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body || "{}"); } catch (_) { /* handled below */ } }
    const isId = (v) => /^[0-9a-f-]{36}$/i.test(String(v || ""));
    const serverWho = isServer && isId(sbody.company_id) ? { server: true, companyId: sbody.company_id, userId: isId(sbody.user_id) ? sbody.user_id : null } : null;
    const who = (path === "/snap/callback" || path === "/tiktok/callback") ? null : path === "/auth/handoff" ? await signedInUser(event) : isServer ? (path === "/snap/event" || path === "/tiktok/event" ? { server: true } : serverWho) : await caller(event);
    if (!who && path !== "/snap/callback" && path !== "/tiktok/callback") return reply(401, { error: "Sign in first." });
    let body = {};
    try { body = event.body ? JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body) : {}; } catch (_) { return reply(400, { error: "Bad request." }); }
    return await fn(who, body);
  } catch (e) {
    console.error("revora-ads error:", e && e.stack || e);
    return reply(500, { error: String(e.message || e).slice(0, 250) });
  }
};
