// revora-ads: one Lambda for every ad platform beyond Meta. Snapchat now; TikTok gets its own /tiktok/* routes when approved.
// Called by the dashboard with the logged-in person's Supabase token (Authorization header). Supabase only stores tables here.
// CORS is answered by the Lambda Function URL itself (see ../template.yaml), so this code adds no CORS headers.
//
// Snapchat routes (all POST, JSON):
//   /snap/start       {}                           -> { url }   the Snapchat login address to send the person to
//   /snap/callback    { code, state }              -> { connection }   finishes the login, saves tokens, lists ad accounts
//   /snap/refresh     { connection_id }            -> { connection }   re-reads ad accounts and Public Profiles
//   /snap/disconnect  { connection_id }            -> { ok }
//   /snap/inspect     { connection_id }            -> { accounts: [...] }   read-only health check: what Snapchat lets Revora use per ad account
//
// Secrets (Lambda environment, set by CloudFormation from GitHub secrets): SNAPCHAT_CLIENT_ID, SNAPCHAT_CLIENT_SECRET, SUPABASE_SERVICE_ROLE_KEY.
const crypto = require("crypto");

const SUPA = process.env.SUPABASE_URL || "https://oicqtpjjwmgsiluvkmpu.supabase.co";
const ANON = process.env.SUPABASE_ANON_KEY || "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SNAP_ID = process.env.SNAPCHAT_CLIENT_ID || "";
const SNAP_SECRET = process.env.SNAPCHAT_CLIENT_SECRET || "";
// The one address registered on the Snap app. The login page returns the person here.
const SNAP_REDIRECT = process.env.SNAP_REDIRECT_URI || "https://dash.revoracrm.app/oauth/snap";
const SNAP_SCOPES = "snapchat-marketing-api snapchat-profile-api snapchat-offline-conversions-api";
const SNAP_AUTH = "https://accounts.snapchat.com/login/oauth2";
const ADS_API = "https://adsapi.snapchat.com/v1";
const BIZ_API = "https://businessapi.snapchat.com/v1";
const ALLOWED_ROLES = ["owner", "admin", "buyer"];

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
async function readAccounts(token) {
  const o = await snapGet(`${ADS_API}/me/organizations?with_ad_accounts=true`, token);
  const adAccounts = [], profiles = [];
  for (const item of o.organizations || []) {
    const org = item.organization || {};
    for (const a of org.ad_accounts || []) {
      adAccounts.push({ id: a.id, name: a.name, currency: a.currency, timezone: a.timezone, status: a.status, type: a.type, org_id: org.id, org_name: org.name, roles: a.roles || [] });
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

async function saveConnection(who, token, tokenJson) {
  const me = (await snapGet(`${ADS_API}/me`, token)).me || {};
  const { adAccounts, profiles } = await readAccounts(token);
  const row = {
    company_id: who.companyId, platform: "snapchat", external_user_id: String(me.id || "unknown"),
    external_user_name: me.display_name || me.snapchat_username || me.email || null, status: "active",
    scopes: tokenJson.scope || SNAP_SCOPES, ad_accounts: adAccounts, profiles, connected_by: who.userId,
    last_synced_at: new Date().toISOString(), last_error: null,
  };
  const saved = (await rest("platform_connections?on_conflict=company_id,platform,external_user_id", { method: "POST", body: row, prefer: "resolution=merge-duplicates,return=representation" }))[0];
  await rest("platform_tokens?on_conflict=connection_id", {
    method: "POST", prefer: "resolution=merge-duplicates",
    body: { connection_id: saved.id, access_token: tokenJson.access_token, refresh_token: tokenJson.refresh_token, expires_at: new Date(Date.now() + (tokenJson.expires_in || 3600) * 1000).toISOString(), updated_at: new Date().toISOString() },
  });
  return saved;
}

async function ownConnection(who, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return null;
  return (await rest(`platform_connections?id=eq.${id}&company_id=eq.${who.companyId}&platform=eq.snapchat&select=*&limit=1`))[0] || null;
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
      const upd = (await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", prefer: "return=representation", body: { ad_accounts: adAccounts, profiles, status: "active", last_synced_at: new Date().toISOString(), last_error: null } }))[0];
      return reply(200, { connection: upd });
    } catch (e) {
      await rest(`platform_connections?id=eq.${c.id}`, { method: "PATCH", body: { status: "error", last_error: String(e.message || e).slice(0, 300) } }).catch(() => {});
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

  async "/snap/disconnect"(who, b) {
    const c = await ownConnection(who, b.connection_id);
    if (!c) return reply(404, { error: "Connection not found." });
    await rest(`platform_connections?id=eq.${c.id}`, { method: "DELETE" }); // tokens go with it
    return reply(200, { ok: true });
  },
};

exports.handler = async (event) => {
  try {
    // A direct invoke (not through the Function URL) can only come from an AWS-signed caller. Used for read-only checks from the build machine.
    if (event && event._internal === true && !event.requestContext && event.path === "/snap/inspect") {
      const c = (await rest(`platform_connections?id=eq.${String(event.body?.connection_id || "").replace(/[^0-9a-f-]/gi, "")}&select=company_id&limit=1`))[0];
      if (!c) return reply(404, { error: "Connection not found." });
      return await routes["/snap/inspect"]({ companyId: c.company_id }, event.body);
    }
    if ((event.requestContext?.http?.method || "POST") !== "POST") return reply(405, { error: "POST only." });
    const path = (event.rawPath || "/").replace(/\/+$/, "") || "/";
    const fn = routes[path];
    if (!fn) return reply(404, { error: "Unknown route." });
    const who = path === "/snap/callback" ? null : await caller(event);
    if (!who && path !== "/snap/callback") return reply(401, { error: "Sign in first." });
    let body = {};
    try { body = event.body ? JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body) : {}; } catch (_) { return reply(400, { error: "Bad request." }); }
    return await fn(who, body);
  } catch (e) {
    console.error("revora-ads error:", e && e.stack || e);
    return reply(500, { error: String(e.message || e).slice(0, 250) });
  }
};
