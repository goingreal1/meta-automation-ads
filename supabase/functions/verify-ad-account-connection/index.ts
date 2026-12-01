import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { companyPages, metaList } from "../_shared/adAssets.ts";
// Confirms a Facebook Page and a Meta Pixel are actually reachable from a
// given ad account -- instead of trusting whatever ID someone typed into the
// Settings form. Two Meta endpoints exist specifically for this:
//   /act_{id}/promote_pages -- Pages this ad account is permitted to run ads
//     as (what object_story_spec.page_id needs to be one of).
//   /act_{id}/adspixels -- Pixels/Datasets owned by or shared with this ad
//     account (what the Sales-objective promoted_object.pixel_id needs to be
//     one of).
// A page or pixel ID saved in ad_accounts that isn't in these lists will
// fail at actual launch time with an opaque Meta error -- this lets the
// dashboard catch that before launch, by only offering Meta-confirmed values
// to pick from, instead of a free-text field.
const META_ACCESS_TOKEN = Deno.env.get("META_ACCESS_TOKEN") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const META_GRAPH_BASE = "https://graph.facebook.com/v21.0";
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
const SVC_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
async function getCaller(req, admin) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  if (SVC_KEY && token === SVC_KEY) return {
    service: true,
    company_id: null,
    role: null
  };
  const { data } = await admin.auth.getUser(token);
  if (data?.user) {
    const { data: p } = await admin.from("profiles").select("company_id, role").eq("id", data.user.id).maybeSingle();
    return p?.company_id ? {
      service: false,
      company_id: p.company_id,
      role: p.role
    } : null;
  }
  try {
    const r = await fetch(`${Deno.env.get("SUPABASE_URL") ?? ""}/auth/v1/admin/users?per_page=1`, {
      headers: {
        apikey: token,
        Authorization: `Bearer ${token}`
      }
    });
    if (r.status === 200) return {
      service: true,
      company_id: null,
      role: null
    };
  } catch  {}
  return null;
}
// Which Meta token may read this ad account's Pages and datasets.
// An account added with "Continue with Facebook" is read ONLY with that person's own login -- never Revora's
// shared token, so they see exactly what they connected. Accounts shared with Revora's Business (no Facebook
// login) keep using the shared token. Returns null when a Facebook-login account has no working login left.
async function tokenFor(account, adAccountId) {
  if (!account.meta_connection_id && account.connected_via !== "oauth") return META_ACCESS_TOKEN;
  const works = (c)=>c?.status === "active" && !!c.access_token && c.company_id === account.company_id;
  const fields = "id, access_token, status, company_id, discovered_ad_accounts";
  if (account.meta_connection_id) {
    const { data } = await supabase.from("meta_connections").select(fields).eq("id", account.meta_connection_id).maybeSingle();
    if (works(data)) return data.access_token;
  }
  if (!account.media_buyer_id) return null;
  // Reconnecting replaces the old login: move the account to the buyer's newer one, if it shared this ad account.
  const { data: newer } = await supabase.from("meta_connections").select(fields).eq("media_buyer_id", account.media_buyer_id).eq("company_id", account.company_id).eq("status", "active").order("connected_at", {
    ascending: false
  });
  const hit = (newer ?? []).find((c)=>works(c) && (c.discovered_ad_accounts ?? []).some((a)=>String(a.account_id) === adAccountId));
  if (!hit) return null;
  await supabase.from("ad_accounts").update({
    meta_connection_id: hit.id
  }).eq("id", account.id);
  return hit.access_token;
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
  try {
    const caller = await getCaller(req, supabase);
    if (!caller) return json({
      error: "Not signed in"
    }, 401);
    const body = await req.json().catch(()=>({}));
    if (!body.ad_account_id) return json({
      error: "Missing ad_account_id in request body."
    }, 400);
    const { data: accountRow } = await supabase.from("ad_accounts").select("*").eq("id", body.ad_account_id).maybeSingle();
    if (!accountRow || !caller.service && accountRow.company_id !== caller.company_id) return json({
      error: `No ad_accounts row found for id ${body.ad_account_id}`
    }, 404);
    // meta_ad_account_id is always purely numeric -- a row saved with Meta's
    // own "ID: 123..." label still attached (confirmed this happened live,
    // from pasting straight off Meta's Business Settings page) silently
    // turned every Graph URL below into a dead endpoint. Pull just the
    // digits out instead of trusting whatever got stored.
    const metaAdAccountId = String(accountRow.meta_ad_account_id).trim().replace(/^act_/, "").match(/\d+/)?.[0] || String(accountRow.meta_ad_account_id).trim().replace(/^act_/, "");
    const token = await tokenFor(accountRow, metaAdAccountId);
    if (token === null) return json({
      error: "The Facebook login for this ad account is no longer active. Click Continue with Facebook, share this ad account, then try again."
    }, 400);
    if (!token) return json({
      error: "META_ACCESS_TOKEN secret is not set yet in Supabase."
    }, 500);
    const [pagesRes, pixelsRes] = await Promise.all([
      metaList(`act_${metaAdAccountId}/promote_pages`, token),
      metaList(`act_${metaAdAccountId}/adspixels`, token)
    ]);
    if (pagesRes.error) return json({
      error: `Couldn't reach this ad account's pages: ${pagesRes.error.message}`,
      code: pagesRes.error.code
    }, 400);
    if (pixelsRes.error) return json({
      error: `Couldn't reach this ad account's pixels: ${pixelsRes.error.message}`,
      code: pixelsRes.error.code
    }, 400);
    // Partner-shared accounts are read with Revora's shared token: show each company only its own Pages.
    const pages = await companyPages(supabase, accountRow, pagesRes.data, token, token !== META_ACCESS_TOKEN);
    const pixels = (pixelsRes.data || []).map((p)=>({
        id: p.id,
        name: p.name
      }));
    // Each Page can have a WhatsApp number connected to it (Page Settings ->
    // WhatsApp), which is what populates the dropdown on Meta's own ad form.
    // Reading it back needs the Page's own `whatsapp_number` field -- try it
    // per page so the dashboard can offer the same pick-from-a-list UX
    // instead of free-typing the number. A page with none connected (or a
    // permission this token doesn't have) just comes back without one; that
    // isn't a failure for the rest of the pages.
    const pagesWithWhatsapp = await Promise.all(pages.map(async (p)=>{
      try {
        const r = await fetch(`${META_GRAPH_BASE}/${p.id}?fields=whatsapp_number&access_token=${encodeURIComponent(token)}`).then((r)=>r.json());
        return {
          ...p,
          whatsapp_number: r.whatsapp_number || null
        };
      } catch  {
        return {
          ...p,
          whatsapp_number: null
        };
      }
    }));
    return json({
      success: true,
      pages: pagesWithWhatsapp,
      pixels,
      current_fb_page_id: accountRow.fb_page_id || null,
      current_pixel_id: accountRow.meta_pixel_id || null,
      page_connected: accountRow.fb_page_id ? pagesRes.data.some((p)=>p.id === accountRow.fb_page_id) : null,
      pixel_connected: accountRow.meta_pixel_id ? pixels.some((p)=>p.id === accountRow.meta_pixel_id) : null
    });
  } catch (err) {
    return json({
      error: err.message
    }, 500);
  }
});
