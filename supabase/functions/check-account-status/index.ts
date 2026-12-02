import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { patternsV2 } from "./learn2.ts";
const META_ACCESS_TOKEN = Deno.env.get("META_ACCESS_TOKEN") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
async function getCaller(req, admin) {
  const cs = req.headers.get("x-cron-secret");
  if (cs) {
    const { data: s } = await admin.from("app_secrets").select("value").eq("key", "ads_cron_secret").maybeSingle();
    if (s && s.value === cs) return { service: true, company_id: null, role: null };
  }
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  if (SUPABASE_SERVICE_ROLE_KEY && token === SUPABASE_SERVICE_ROLE_KEY) return {
    service: true,
    company_id: null,
    role: null
  };
  const { data } = await admin.auth.getUser(token);
  if (!data?.user) return null;
  const { data: p } = await admin.from("profiles").select("company_id, role").eq("id", data.user.id).maybeSingle();
  if (!p?.company_id) return null;
  return {
    service: false,
    company_id: p.company_id,
    role: p.role
  };
}
const META_GRAPH_BASE = "https://graph.facebook.com/v20.0";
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
function parseWalletBalance(displayString) {
  if (!displayString) return null;
  const match = displayString.match(/([\d,]+\.\d{2})/);
  if (!match) return null;
  return parseFloat(match[1].replace(/,/g, ""));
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
  if (!META_ACCESS_TOKEN) return json({
    error: "META_ACCESS_TOKEN secret is not set yet in Supabase."
  }, 500);
  try {
    const caller = await getCaller(req, supabase);
    if (!caller) return json({
      error: "Not signed in"
    }, 401);
    const body = await req.json().catch(()=>({}));
    if (caller.service && body.action === "learn_patterns2") return json(await patternsV2(supabase, body.dry_run === true));
    if (caller.service && Array.isArray(body.probe)) {
      // Read-only Graph GETs with the platform token (service callers only). Token is never returned.
      const out = [];
      for (const p of body.probe.slice(0, 12)) {
        if (!/^\/?(me|act_\d+|\d+)(\/(adspixels|assigned_users|owned_pixels|businesses|permissions|assigned_pages|client_pages|client_ad_accounts|client_pixels))?$/.test(String(p.path))) {
          out.push({ path: p.path, error: "path not allowed" });
          continue;
        }
        const u = `${META_GRAPH_BASE}/${String(p.path).replace(/^\//, "")}?${p.fields ? `fields=${encodeURIComponent(p.fields)}&` : ""}access_token=${META_ACCESS_TOKEN}`;
        const r = await fetch(u);
        out.push({ path: p.path, status: r.status, body: await r.json() });
      }
      return json({ probe: out });
    }
    if (!body.ad_account_id) return json({
      error: "Missing ad_account_id in request body."
    }, 400);
    const { data: accountRow } = await supabase.from("ad_accounts").select("*").eq("id", body.ad_account_id).maybeSingle();
    if (!accountRow || !caller.service && accountRow.company_id !== caller.company_id) return json({
      error: `No ad_accounts row found for id ${body.ad_account_id}`
    }, 404);
    const metaAdAccountId = String(accountRow.meta_ad_account_id).replace(/^act_/, "");
    const fields = "account_id,name,balance,amount_spent,spend_cap,currency,funding_source_details,account_status";
    const url = `${META_GRAPH_BASE}/act_${metaAdAccountId}?fields=${fields}&access_token=${META_ACCESS_TOKEN}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.error) return json({
      error: data.error.message,
      code: data.error.code,
      type: data.error.type
    }, 400);
    // funding_source_details.display_string holds the real remaining prepaid
    // wallet balance for wallet-funded accounts (e.g. "Available balance
    // (NGN8,554.30)") -- this is the number the person actually sees in
    // Meta's own UI. The plain `balance` field is accrued UNBILLED SPEND
    // (what you currently owe since the last charge), not funds left --
    // it should only be used as a last-resort fallback for non-wallet
    // (card/threshold-billed) accounts that have no wallet balance at all.
    const walletBalance = parseWalletBalance(data.funding_source_details?.display_string);
    let finalBalance = walletBalance !== null ? walletBalance : data.balance !== undefined ? Number(data.balance) / 100 : null;
    let amountSpent = data.amount_spent !== undefined ? Number(data.amount_spent) / 100 : null;
    // A Revora-managed ad account is paid by Revora's card: the customer's balance is their Revora wallet, and spend is shown with Revora's markup.
    const managed = accountRow.billing_mode === "managed";
    if (managed) {
      const { data: w } = await supabase.rpc("account_wallet_balance", {
        p_account: accountRow.id
      });
      finalBalance = Math.max(0, Number(w ?? 0));
      if (amountSpent !== null) amountSpent = amountSpent * (1 + Number(accountRow.markup_pct ?? 0) / 100);
    }
    await supabase.from("ad_accounts").update({
      balance_naira: finalBalance,
      balance_updated_at: new Date().toISOString()
    }).eq("id", accountRow.id);
    return json({
      success: true,
      balance_source: managed ? "wallet" : walletBalance !== null ? "wallet" : "accrued_spend_fallback",
      balance_naira: finalBalance,
      name: data.name,
      currency: data.currency ?? "NGN",
      status: data.account_status === 1 ? "ACTIVE" : `status_code_${data.account_status}`,
      amount_spent_naira: amountSpent,
      spend_cap_naira: managed ? null : data.spend_cap ? Number(data.spend_cap) / 100 : null,
      ...managed ? {} : {
        raw: data
      }
    });
  } catch (err) {
    return json({
      error: err.message
    }, 500);
  }
});
