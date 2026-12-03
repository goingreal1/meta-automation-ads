import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
// Settings -> Company -> Pickup address.
// Saves where the courier collects a company's parcels, after checking the address with Shipbubble.
//   POST { name, phone, email, address }   owner / admin only
// On success the four fields are saved on the company. In live mode the Shipbubble address code is cached
// so deliveries do not re-validate; any change clears the old code.
// If Shipbubble cannot find the address nothing is saved and the seller is told what to fix.
// If no Shipbubble key is configured the details are saved and checked at the first delivery instead.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(SUPABASE_URL, SERVICE_KEY);
const BASE = "https://api.shipbubble.com/v1";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey"
};
const json = (obj, status = 200)=>new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...CORS }
  });
function toE164NG(raw) {
  if (!raw) return null;
  let d = String(raw).replace(/\D/g, "");
  if (d.startsWith("0") && d.length === 11) d = "234" + d.slice(1);
  if (d.length === 10 && /^[789]/.test(d)) d = "234" + d;
  if (!/^234[789]\d{9}$/.test(d)) return null;
  return "+" + d;
}
async function getCaller(req) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  if (!data?.user) return null;
  const { data: p } = await admin.from("profiles").select("company_id, role").eq("id", data.user.id).maybeSingle();
  return p?.company_id ? { id: data.user.id, company_id: p.company_id, role: p.role } : null;
}
async function secret(key) {
  const { data } = await admin.from("app_secrets").select("value").eq("key", key).maybeSingle();
  return data?.value ?? null;
}
Deno.serve(async (req)=>{
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const me = await getCaller(req);
  if (!me) return json({ error: "Please sign in again." }, 401);
  if (me.role !== "owner" && me.role !== "admin") return json({ error: "Only the owner or an admin can change the pickup address." }, 403);
  const b = await req.json().catch(()=>({}));
  const name = String(b.name ?? "").trim().slice(0, 80);
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 120);
  const address = String(b.address ?? "").trim().replace(/\s+/g, " ").slice(0, 300);
  const phone = toE164NG(b.phone);
  if (name.length < 2) return json({ error: "Enter the name the courier should ask for at pickup." }, 400);
  if (!phone) return json({ error: "Enter a Nigerian phone number the courier can call, like 0803 123 4567." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
  if (address.length < 10) return json({ error: "Enter the full address: house number, street, area and city." }, 400);
  const full = /nigeria/i.test(address) ? address : `${address}, Nigeria`;
  const apiKey = Deno.env.get("SHIPBUBBLE_API_KEY") || await secret("shipbubble_api_key");
  const live = !!apiKey && apiKey.startsWith("sb_prod");
  let code = null;
  let checked = false;
  let formatted = null;
  if (apiKey) {
    const res = await fetch(`${BASE}/shipping/address/validate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, address: full })
    });
    const j = await res.json().catch(()=>({}));
    code = j?.data?.address_code ?? null;
    formatted = j?.data?.formatted_address ?? j?.data?.address ?? null;
    if (!res.ok || j?.status === "failed" || !code) {
      return json({
        error: "The courier could not find this address. Add the street, area and city (for example: 12 Allen Avenue, Ikeja, Lagos), then try again.",
        detail: j?.message ?? null
      }, 422);
    }
    checked = true;
  }
  const { error } = await admin.from("companies").update({
    pickup_name: name,
    pickup_phone: phone,
    pickup_email: email,
    pickup_address: address,
    shipbubble_sender_address_code: checked && live ? code : null
  }).eq("id", me.company_id);
  if (error) return json({ error: "Could not save. Try again." }, 500);
  return json({ ok: true, checked, formatted_address: formatted, phone });
});
