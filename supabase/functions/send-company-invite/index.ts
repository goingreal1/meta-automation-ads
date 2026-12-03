import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL") ?? "";
const DASHBOARD_BASE_URL = (Deno.env.get("DASHBOARD_BASE_URL") ?? "").replace(/\/+$/, "");
import { renderHolidayEmail, NEW_MONTH_DEC, PRESETS, CHRISTMAS_EVE, NEW_YEARS_EVE, BIRTHDAY, ONBOARDING, genericHoliday } from "./holiday-email.js";
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

const BASE = (DASHBOARD_BASE_URL || "https://revoracrm.online");
const SEND_CAP = 90; // Resend free plan allows 100/day
async function tokenFor(uid) {
  await supabase.from("email_unsub").upsert({ user_id: uid }, { onConflict: "user_id", ignoreDuplicates: true });
  const { data } = await supabase.from("email_unsub").select("token, holiday_optout, onboarding_optout").eq("user_id", uid).maybeSingle();
  return data;
}
async function sendOne(uid, email, firstName, key, kind, occ, optoutField, state) {
  if (state.sent >= SEND_CAP) { state.deferred++; return; }
  const u = await tokenFor(uid);
  if (!u || u[optoutField]) return;
  const ins = await supabase.from("email_log").insert({ user_id: uid, dedupe_key: key, kind });
  if (ins.error) return; // already sent (unique) or error
  const m = renderHolidayEmail(occ, { firstName, baseUrl: BASE, unsubLabel: optoutField === "holiday_optout" ? "Unsubscribe from holiday emails" : "Unsubscribe from getting-started emails", unsubscribeUrl: `${BASE}/unsubscribe.html?t=${u.token}&s=${optoutField === "holiday_optout" ? "holiday" : "onboarding"}` });
  if (state.dry) { await supabase.from("email_log").delete().eq("user_id", uid).eq("dedupe_key", key); state.sent++; state.would.push(kind + ":" + key); return; }
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: RESEND_FROM_EMAIL, to: [email], subject: m.subject, html: m.html, text: m.text }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { await supabase.from("email_log").delete().eq("user_id", uid).eq("dedupe_key", key); state.failed++; state.lastError = d?.message || r.status; return; }
  await supabase.from("email_log").update({ resend_id: d.id }).eq("user_id", uid).eq("dedupe_key", key);
  state.sent++;
}
async function todaysOccasions(md, year) {
  const out = [];
  if (md === "12-01") out.push({ key: `month:${year}-12`, occ: NEW_MONTH_DEC });
  if (md === "12-24") out.push({ key: `xmaseve:${year}`, occ: CHRISTMAS_EVE });
  if (md === "12-31") out.push({ key: `nye:${year}`, occ: NEW_YEARS_EVE });
  try {
    const r = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/NG`);
    if (r.ok) for (const h of await r.json()) if (h.date.slice(5) === md) {
      const n = String(h.name).toLowerCase();
      out.push({ key: `holiday:${h.date}`, occ: PRESETS[n] || genericHoliday(h.name) });
    }
  } catch (_) {}
  return out;
}
async function runLifecycle(body) {
  const state = { sent: 0, failed: 0, deferred: 0, would: [], dry: !!body.dry_run, lastError: null };
  const lagos = new Date(Date.now() + 3600000);
  const md = body.force_date ? String(body.force_date) : lagos.toISOString().slice(5, 10);
  const year = lagos.getUTCFullYear();
  const occs = body.skip_holidays ? [] : await todaysOccasions(md, year);
  // welcome_only: a quick sweep (every few minutes) that sends just the welcome email to people who signed up in the last few hours.
  const welcomeOnly = !!body.welcome_only;
  let pq = supabase.from("profiles").select("id, company_id, role, display_name, birth_day, birth_month, created_at");
  if (welcomeOnly) pq = pq.eq("role", "owner").gte("created_at", new Date(Date.now() - 6 * 3600000).toISOString());
  const { data: profs } = await pq;
  const only = body.only_user_id;
  for (const p of profs || []) {
    if (only && p.id !== only) continue;
    const { data: ures } = await supabase.auth.admin.getUserById(p.id);
    const au = ures?.user; if (!au?.email) continue;
    const first = (p.display_name || "").trim().split(/\s+/)[0] || "";
    if (welcomeOnly) { await sendOne(p.id, au.email, first, "onb:welcome", "onboarding", ONBOARDING.welcome, "onboarding_optout", state); continue; }
    for (const o of occs) await sendOne(p.id, au.email, first, o.key, "holiday", o.occ, "holiday_optout", state);
    if (p.birth_month && p.birth_day && String(p.birth_month).padStart(2, "0") + "-" + String(p.birth_day).padStart(2, "0") === md && !body.skip_birthdays)
      await sendOne(p.id, au.email, first, `bday:${year}`, "birthday", BIRTHDAY, "holiday_optout", state);
    if (body.skip_onboarding || !["owner", "admin"].includes(p.role)) continue;
    const age = (Date.now() - new Date(au.created_at).getTime()) / 86400000;
    if (age > 30) continue;
    const cid = p.company_id;
    const cnt = async (t) => (await supabase.from(t).select("id", { count: "exact", head: true }).eq("company_id", cid)).count || 0;
    if (age < 3 && p.role === "owner") await sendOne(p.id, au.email, first, "onb:welcome", "onboarding", ONBOARDING.welcome, "onboarding_optout", state);
    if (age >= 4.5 && age < 7) {
      const { data: co } = await supabase.from("companies").select("plan, trial_ends_at").eq("id", cid).maybeSingle();
      const left = co?.trial_ends_at ? (new Date(co.trial_ends_at).getTime() - Date.now()) / 86400000 : -1;
      if (co?.plan === "trial" && left > 0 && left <= 2.5) await sendOne(p.id, au.email, first, "onb:trial_ending", "onboarding", ONBOARDING.trial_ending, "onboarding_optout", state);
    }
    if (age >= 1 && age <= 10 && (await cnt("meta_connections")) === 0) await sendOne(p.id, au.email, first, "onb:connect_meta", "onboarding", ONBOARDING.connect_meta, "onboarding_optout", state);
    const camps = age >= 3 ? (await cnt("campaigns")) + (await cnt("campaign_drafts")) : 1;
    if (age >= 3 && age <= 14 && camps === 0) await sendOne(p.id, au.email, first, "onb:first_campaign", "onboarding", ONBOARDING.first_campaign, "onboarding_optout", state);
    if (age >= 7 && age <= 21 && (await cnt("products")) === 0) await sendOne(p.id, au.email, first, "onb:add_product", "onboarding", ONBOARDING.add_product, "onboarding_optout", state);
    if (age >= 14 && camps === 0) await sendOne(p.id, au.email, first, "onb:checkin", "onboarding", ONBOARDING.checkin, "onboarding_optout", state);
  }
  return { date: md, occasions: occs.map((o) => o.key), sent: state.sent, failed: state.failed, deferred: state.deferred, dry_run: state.dry, would: state.would.slice(0, 40), lastError: state.lastError };
}
async function cronOk(req) {
  const h = req.headers.get("x-cron-secret"); if (!h) return false;
  const { data } = await supabase.from("app_secrets").select("value").eq("key", "ads_cron_secret").maybeSingle();
  return !!data && data.value === h;
}
Deno.serve(async (req)=>{
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey"
      }
    });
  }
  if (req.method !== "POST") return json({
    error: "POST only"
  }, 405);
  {
    let peek = null;
    try { peek = await req.clone().json(); } catch (_) {}
    if (peek && peek.action === "unsubscribe") {
      if (!peek.token) return json({ error: "token required" }, 400);
      const upd = peek.scope === "onboarding" ? { onboarding_optout: true } : { holiday_optout: true };
      const { data, error } = await supabase.from("email_unsub").update({ ...upd, updated_at: new Date().toISOString() }).eq("token", peek.token).select("user_id");
      if (error || !data?.length) return json({ error: "Invalid link." }, 404);
      return json({ ok: true });
    }
    if (peek && peek.action === "lifecycle") {
      if (!(await cronOk(req))) return json({ error: "Forbidden" }, 403);
      if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) return json({ error: "Resend not configured" }, 500);
      return json(await runLifecycle(peek));
    }
  }
  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL || !DASHBOARD_BASE_URL) {
    return json({
      error: "Email sending isn't configured yet -- RESEND_API_KEY, RESEND_FROM_EMAIL and DASHBOARD_BASE_URL need to be set as Supabase edge function secrets."
    }, 500);
  }
  try {
    const { access_token, token, email } = await req.json();
    if (!access_token || !token || !email) return json({
      error: "access_token, token and email are required"
    }, 400);
    const { data: { user }, error: authErr } = await supabase.auth.getUser(access_token);
    if (authErr || !user) return json({
      error: "Not signed in."
    }, 401);
    const { data: callerProfile } = await supabase.from("profiles").select("role, company_id").eq("id", user.id).maybeSingle();
    if (!callerProfile || ![
      "owner",
      "admin"
    ].includes(callerProfile.role)) {
      return json({
        error: "Only an owner or admin can send invites."
      }, 403);
    }
    const { data: invite } = await supabase.from("company_invites").select("id, role, email, company_id, used_at, expires_at").eq("token", token).maybeSingle();
    if (!invite) return json({
      error: "Invite not found."
    }, 404);
    if (invite.company_id !== callerProfile.company_id) return json({
      error: "That invite doesn't belong to your company."
    }, 403);
    if (invite.used_at) return json({
      error: "This invite has already been used."
    }, 400);
    if (invite.email && invite.email.toLowerCase() !== String(email).toLowerCase()) {
      return json({
        error: "That email doesn't match this invite."
      }, 400);
    }
    const { data: company } = await supabase.from("companies").select("name").eq("id", invite.company_id).maybeSingle();
    const companyName = company?.name || "the team";
    const joinUrl = `${DASHBOARD_BASE_URL}/setup-company.html?invite=${encodeURIComponent(token)}`;
    const roleLabel = {
      buyer: "Media Buyer",
      admin: "Admin",
      customer_care: "Customer Care",
      delivery_agent: "Delivery Agent"
    }[invite.role] || invite.role;
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: [
          email
        ],
        subject: `You've been invited to join ${companyName}`,
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <h2 style="margin:0 0 12px;">You're invited to join ${companyName}</h2>
            <p style="color:#444;">You've been invited as a <strong>${roleLabel}</strong>. Click below to set your name and password -- you'll land straight in the dashboard.</p>
            <p style="margin:24px 0;"><a href="${joinUrl}" style="background:#1a9e75;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Accept invite</a></p>
            <p style="color:#888;font-size:12px;">Or paste this link into your browser: ${joinUrl}</p>
            <p style="color:#aaa;font-size:11px;">This link expires after a while -- if it's expired, ask whoever invited you to send a new one.</p>
          </div>
        `
      })
    });
    const resendData = await resendRes.json();
    if (!resendRes.ok) throw new Error(resendData?.message || "Resend rejected the email.");
    return json({
      ok: true,
      id: resendData.id
    });
  } catch (err) {
    console.error("send-company-invite error:", err);
    return json({
      error: err.message
    }, 500);
  }
});
