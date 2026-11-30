import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
// Event Manager inside the dashboard, per ad account: datasets (pixels), event counts, browser vs server, creating a dataset,
// choosing which one the account uses, sending a test event, customer-detail (match) quality, and custom conversions.
//   POST { action: "overview", ad_account_id, days? }
//   POST { action: "create_dataset", ad_account_id, name? }
//   POST { action: "use_dataset", ad_account_id, pixel_id }
//   POST { action: "attach_dataset", ad_account_id, pixel_id, business_id }   give this ad account access to a dataset that lives in the person's Meta business, then use it
//   POST { action: "quality", ad_account_id, pixel_id?, days? }
//   POST { action: "conversions", ad_account_id }
//   POST { action: "conversion_create", ad_account_id, name, contains, type?, value?, pixel_id? }
//   POST { action: "test_event", ad_account_id, pixel_id, test_code, event_name? }
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SHARED_TOKEN = Deno.env.get("META_ACCESS_TOKEN") ?? "";
const GRAPH = "https://graph.facebook.com/v22.0";
const admin = createClient(SUPABASE_URL, SERVICE_KEY);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info"
};
const json = (o, s = 200)=>new Response(JSON.stringify(o), {
    status: s,
    headers: {
      "Content-Type": "application/json",
      ...CORS
    }
  });
const EVENTS = new Set([
  "PageView",
  "ViewContent",
  "InitiateCheckout",
  "Lead",
  "Purchase"
]);
async function g(path, token, method = "GET", body) {
  const isGet = method === "GET";
  const url = `${GRAPH}${path}${isGet ? (path.includes("?") ? "&" : "?") + "access_token=" + encodeURIComponent(token) : ""}`;
  const init = isGet ? undefined : typeof body === "string" ? {
    method,
    headers: {
      "Content-Type": "application/json"
    },
    body
  } : {
    method,
    body: new URLSearchParams({
      ...body ?? {},
      access_token: token
    })
  };
  const r = await fetch(url, init);
  const j = await r.json().catch(()=>({}));
  if (j?.error) throw new Error(j.error.error_user_msg || j.error.message || "Meta refused the request");
  return j;
}
// Datasets in the person's Meta businesses (Meta only lists a dataset on an ad account once it is assigned to it).
async function businessDatasets(token: string, skip: Set<string>) {
  const out: any[] = [];
  const bizs = await g(`/me/businesses?fields=id,name&limit=10`, token);
  for (const bz of (bizs?.data ?? []).slice(0, 5)) {
    try {
      const l = await g(`/${bz.id}/adspixels?fields=id,name&limit=25`, token);
      for (const p of l?.data ?? []) if (!skip.has(String(p.id))) out.push({ id: String(p.id), name: p.name ?? null, business_id: String(bz.id), business_name: bz.name ?? null });
    } catch (_) { /* a business without dataset access is skipped */ }
  }
  return out;
}
async function sha(v) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v.trim().toLowerCase())))).map((b)=>b.toString(16).padStart(2, "0")).join("");
}
Deno.serve(async (req)=>{
  if (req.method === "OPTIONS") return new Response(null, {
    status: 204,
    headers: CORS
  });
  if (req.method !== "POST") return json({
    error: "POST only"
  }, 405);
  let b = {};
  try {
    b = await req.json();
  } catch  {
    return json({
      error: "Bad request"
    }, 400);
  }
  // Platform (x-cron-secret): find a dataset in the Meta businesses Revora's access can see, and give ad accounts access to it on Meta.
  const cronGiven = req.headers.get("x-cron-secret") ?? "";
  if (cronGiven && String(b?.action ?? "").startsWith("platform_")) {
    const { data: sec } = await admin.from("app_secrets").select("value").eq("key", "ads_cron_secret").maybeSingle();
    if (sec?.value && sec.value === cronGiven) {
      const pa = String(b?.action ?? ""), pid0 = String(b?.pixel_id ?? "").replace(/\D/g, "");
      try {
        if (pa === "platform_pixel_scan") {
          const out: any = { pixel_id: pid0, businesses: [], found_in: [] };
          try { out.pixel = await g(`/${pid0}?fields=id,name,owner_business{id,name},is_unavailable`, SHARED_TOKEN); } catch (e) { out.pixel_error = String(e.message ?? e).slice(0, 220); }
          const bizs = await g(`/me/businesses?fields=id,name&limit=25`, SHARED_TOKEN).catch((e)=>({ data: [], error: String(e.message ?? e).slice(0, 200) }));
          out.businesses = (bizs?.data ?? []).map((x: any)=>({ id: x.id, name: x.name })); if (bizs?.error) out.businesses_error = bizs.error;
          for (const bz of bizs?.data ?? []) for (const edge of ["owned_pixels", "client_pixels", "adspixels"]) {
            try { const l = await g(`/${bz.id}/${edge}?fields=id,name&limit=50`, SHARED_TOKEN); if ((l?.data ?? []).some((p: any)=>String(p.id) === pid0)) out.found_in.push({ business: bz.name, business_id: bz.id, edge }); } catch (_) { /* this edge is not readable */ }
          }
          try { out.shared_accounts = ((await g(`/${pid0}/shared_accounts?fields=id,account_id&limit=50`, SHARED_TOKEN))?.data ?? []); } catch (e) { out.shared_error = String(e.message ?? e).slice(0, 200); }
          return json({ ok: true, ...out });
        }
        if (pa === "platform_pixel_share") {
          const acts = (Array.isArray(b?.act_ids) ? b.act_ids : []).map((x: any)=>String(x).replace(/\D/g, "")).filter(Boolean);
          let biz0 = String(b?.business_id ?? "").replace(/\D/g, "");
          if (!biz0) { try { biz0 = String((await g(`/${pid0}?fields=owner_business`, SHARED_TOKEN))?.owner_business?.id ?? ""); } catch (_) { /* unknown owner */ } }
          const results: any[] = [];
          for (const a of acts) {
            let ok = false, err = "", sees = false;
            try { await g(`/${pid0}/shared_accounts`, SHARED_TOKEN, "POST", { account_id: a, business: biz0 }); ok = true; } catch (e) { err = String(e.message ?? e).slice(0, 300); }
            try { const l = await g(`/act_${a}/adspixels?fields=id&limit=50`, SHARED_TOKEN); sees = (l?.data ?? []).some((p: any)=>String(p.id) === pid0); } catch (_) { /* cannot read this account's list */ }
            results.push({ act: a, shared: ok, error: err || undefined, account_sees_pixel: sees });
          }
          return json({ ok: true, pixel_id: pid0, business_id: biz0, results });
        }
        return json({ error: "Unknown platform action" }, 400);
      } catch (e) { return json({ ok: false, error: String(e.message ?? e).slice(0, 300) }); }
    }
  }
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u } = jwt ? await admin.auth.getUser(jwt) : {
    data: null
  };
  if (!u?.user) return json({
    error: "Not signed in."
  }, 401);
  const { data: me } = await admin.from("profiles").select("id, role, company_id, media_buyer_id").eq("id", u.user.id).maybeSingle();
  if (!me?.company_id || ![
    "owner",
    "admin",
    "buyer"
  ].includes(me.role)) return json({
    error: "Not allowed."
  }, 403);
  // Datasets as their own list: every dataset on the person's ad accounts or in their Meta business, create one, and choose which ad accounts use it.
  const act0 = String(b?.action ?? "");
  if (["list_datasets", "create_dataset_biz", "link_dataset"].includes(act0)) {
    const { data: all } = await admin.from("ad_accounts").select("id, meta_ad_account_id, nickname, name, meta_pixel_id, pixel_name, meta_connection_id, media_buyer_id").eq("company_id", me.company_id);
    const mine = (all ?? []).filter((a: any)=>me.role !== "buyer" || a.media_buyer_id === me.media_buyer_id);
    const conns = new Map<string, string>();
    for (const a of mine) if (a.meta_connection_id && !conns.has(a.meta_connection_id)) {
      const { data: c } = await admin.from("meta_connections").select("access_token, status").eq("id", a.meta_connection_id).maybeSingle();
      if (c?.status === "active" && c.access_token) conns.set(a.meta_connection_id, c.access_token);
    }
    // Ad accounts shared with Revora (no login of their own) are read and linked with Revora's access; only the person's own Meta login can reach their business.
    const ownOf = (a: any)=>!!(a?.meta_connection_id && conns.get(a.meta_connection_id));
    const tokOf = (a: any)=>(a?.meta_connection_id ? conns.get(a.meta_connection_id) : null) ?? (SHARED_TOKEN || null);
    const actId = (a: any)=>String(a.meta_ad_account_id).replace(/^act_/, "");
    try {
      if (act0 === "list_datasets") {
        const ds = new Map<string, any>();
        const put = (id: any, name: any, extra?: any)=>{ const k = String(id); const d = ds.get(k) ?? { id: k, name: null, business_id: null, business_name: null, account_ids: [] }; if (name && !d.name) d.name = name; if (extra) Object.assign(d, extra); ds.set(k, d); return d; };
        for (const a of mine) {
          const t = tokOf(a);
          if (t) { try { const l = await g(`/act_${actId(a)}/adspixels?fields=id,name&limit=25`, t); for (const p of l?.data ?? []) { const d = put(p.id, p.name); if (!d.account_ids.includes(a.id)) d.account_ids.push(a.id); } } catch (_) { /* this account's list is skipped */ } }
          if (a.meta_pixel_id) { const d = put(a.meta_pixel_id, a.pixel_name); if (!d.account_ids.includes(a.id)) d.account_ids.push(a.id); }
        }
        let business_error: string | undefined;
        for (const t of conns.values()) { try { for (const p of await businessDatasets(t, new Set())) put(p.id, p.name, { business_id: p.business_id, business_name: p.business_name }); } catch (e) { business_error = String(e.message ?? e).slice(0, 160); } }
        return json({ ok: true, datasets: [...ds.values()], accounts: mine.map((a: any)=>({ id: a.id, name: a.nickname ?? a.name ?? a.meta_ad_account_id, own: ownOf(a), pixel_id: a.meta_pixel_id ?? null, pixel_name: a.pixel_name ?? null })), can_create: conns.size > 0, business_error });
      }
      if (act0 === "create_dataset_biz") {
        const name = String(b?.name ?? "").trim().slice(0, 60);
        if (!name) return json({ error: "Give the dataset a name." }, 400);
        // For a chosen ad account (including one shared with Revora as a partner) the dataset is created on that ad account with Revora's or the person's own access, and linked to it.
        const acc = mine.find((x: any)=>x.id === String(b?.ad_account_id ?? ""));
        if (acc) {
          const ta = tokOf(acc);
          if (!ta) return json({ error: "Meta is not connected for this ad account." }, 400);
          const ex = await g(`/act_${actId(acc)}/adspixels?fields=id,name`, ta);
          const p0 = (ex?.data ?? [])[0];
          if (p0) { await admin.from("ad_accounts").update({ meta_pixel_id: String(p0.id), pixel_name: p0.name ?? null }).eq("id", acc.id); return json({ ok: true, pixel_id: String(p0.id), name: p0.name ?? name, existing: true, ad_account_id: acc.id }); }
          const cc = await g(`/act_${actId(acc)}/adspixels`, ta, "POST", { name });
          await admin.from("ad_accounts").update({ meta_pixel_id: String(cc?.id ?? ""), pixel_name: name }).eq("id", acc.id);
          return json({ ok: true, pixel_id: String(cc?.id ?? ""), name, ad_account_id: acc.id });
        }
        const t = [...conns.values()][0];
        if (!t) return json({ error: "Pick the ad account this dataset is for." }, 400);
        let biz = String(b?.business_id ?? "").replace(/\D/g, "");
        if (!biz) { const bz = await g(`/me/businesses?fields=id,name&limit=5`, t); biz = String(bz?.data?.[0]?.id ?? ""); }
        if (!biz) return json({ error: "No Meta business was found on your login. Create the dataset in Meta's Events Manager, then it will show here." }, 400);
        const c = await g(`/${biz}/adspixels`, t, "POST", { name });
        return json({ ok: true, pixel_id: String(c?.id ?? ""), name, business_id: biz });
      }
      // link_dataset: give the picked ad accounts this dataset, stop it for the unpicked ones that used it
      const pid = String(b?.pixel_id ?? "").replace(/\D/g, ""), biz = String(b?.business_id ?? "").replace(/\D/g, ""), nm = String(b?.name ?? "").slice(0, 80) || null;
      if (!pid) return json({ error: "Pick a dataset first." }, 400);
      const results: any[] = [];
      for (const id of Array.isArray(b?.link) ? b.link.map(String) : []) {
        const a = mine.find((x: any)=>x.id === id);
        if (!a) { results.push({ id, ok: false, error: "Ad account not found." }); continue; }
        const t = tokOf(a);
        if (!t) { results.push({ id, ok: false, error: "Meta is not connected for this ad account." }); continue; }
        try {
          const have = await g(`/act_${actId(a)}/adspixels?fields=id,name&limit=50`, t);
          const hit = (have?.data ?? []).find((p: any)=>String(p.id) === pid);
          if (!hit) {
            // Give the ad account access on Meta itself (the dataset's own business shares it), then confirm Meta really lists it. Only then is it saved in Revora.
            let bz2 = biz;
            if (!bz2) { try { bz2 = String((await g(`/${pid}?fields=owner_business`, t))?.owner_business?.id ?? ""); } catch (_) { /* owner unknown */ } }
            if (!bz2) throw new Error("This dataset is not on the ad account yet and its Meta business is unknown.");
            if (ownOf(a)) {
              const found = (await businessDatasets(t, new Set())).find((x: any)=>x.id === pid && x.business_id === bz2);
              if (!found) throw new Error("That dataset is not in your Meta business.");
            }
            try { await g(`/${pid}/shared_accounts`, t, "POST", { account_id: actId(a), business: bz2 }); } catch (e) { throw new Error("Meta would not give this ad account access to the dataset: " + String(e.message ?? e).slice(0, 160)); }
            const again = await g(`/act_${actId(a)}/adspixels?fields=id,name&limit=50`, t);
            if (!(again?.data ?? []).some((p: any)=>String(p.id) === pid)) throw new Error("Meta did not give this ad account access to the dataset, so it was not linked.");
          }
          await admin.from("ad_accounts").update({ meta_pixel_id: pid, pixel_name: hit?.name ?? nm }).eq("id", a.id);
          results.push({ id, ok: true });
        } catch (e) { results.push({ id, ok: false, error: String(e.message ?? e).slice(0, 200) }); }
      }
      for (const id of Array.isArray(b?.unlink) ? b.unlink.map(String) : []) {
        const a = mine.find((x: any)=>x.id === id);
        if (a && String(a.meta_pixel_id ?? "") === pid) { await admin.from("ad_accounts").update({ meta_pixel_id: null, pixel_name: null }).eq("id", a.id); results.push({ id, ok: true, unlinked: true }); }
      }
      return json({ ok: results.every((r)=>r.ok), results });
    } catch (e) { return json({ error: String(e.message ?? e).slice(0, 240) }, 502); }
  }
  const { data: acct } = await admin.from("ad_accounts").select("id, meta_ad_account_id, nickname, name, meta_pixel_id, meta_connection_id, media_buyer_id, billing_mode, company_id").eq("id", String(b?.ad_account_id ?? "")).eq("company_id", me.company_id).maybeSingle();
  if (!acct) return json({
    error: "Ad account not found."
  }, 404);
  if (me.role === "buyer" && acct.media_buyer_id !== me.media_buyer_id) return json({
    error: "That ad account is not yours."
  }, 403);
  const act = String(acct.meta_ad_account_id).replace(/^act_/, "");
  let token = SHARED_TOKEN, own = false;
  if (acct.meta_connection_id) {
    const { data: c } = await admin.from("meta_connections").select("access_token, status").eq("id", acct.meta_connection_id).maybeSingle();
    if (c?.status === "active" && c.access_token) {
      token = c.access_token;
      own = true;
    }
  }
  if (!token) return json({
    error: "Meta is not connected."
  }, 500);
  const action = String(b?.action ?? "overview");
  try {
    if (action === "overview") {
      const days = Math.min(Math.max(Number(b?.days) || 7, 1), 30);
      const start = Math.floor(Date.now() / 1000) - days * 86400;
      const list = await g(`/act_${act}/adspixels?fields=id,name,last_fired_time,creation_time,is_unavailable&limit=25`, token);
      const pixels = [];
      for (const p of (list?.data ?? []).slice(0, 8)){
        const row = {
          id: p.id,
          name: p.name,
          last_fired_time: p.last_fired_time ?? null,
          created: p.creation_time ?? null,
          unavailable: p.is_unavailable === true,
          active: String(acct.meta_pixel_id ?? "") === String(p.id),
          events: {},
          daily: [],
          methods: {}
        };
        try {
          const st = await g(`/${p.id}/stats?aggregation=event&start_time=${start}`, token);
          const perDay = {};
          for (const bucket of st?.data ?? []){
            const day = String(bucket.start_time ?? "").slice(0, 10);
            for (const e of bucket?.data ?? []){
              row.events[e.value] = (row.events[e.value] || 0) + Number(e.count || 0);
              if (day) perDay[day] = (perDay[day] || 0) + Number(e.count || 0);
            }
          }
          row.daily = Object.entries(perDay).sort().map(([date, total])=>({
              date,
              total
            }));
        } catch (e) {
          row.stats_error = e.message.slice(0, 160);
        }
        try {
          // Where the events came from: the browser pixel or the server (Conversions API).
          const m = await g(`/${p.id}/stats?aggregation=event_detection_method&start_time=${start}`, token);
          for (const bucket of m?.data ?? [])for (const e of bucket?.data ?? [])row.methods[e.value] = (row.methods[e.value] || 0) + Number(e.count || 0);
        } catch  {}
        pixels.push(row);
      }
      let available: any[] = [], available_error: string | undefined;
      if (own) try { available = await businessDatasets(token, new Set(pixels.map((p)=>String(p.id)))); } catch (e) { available_error = String(e.message ?? e).slice(0, 200); }
      return json({
        ok: true,
        available,
        available_error,
        ad_account: acct.nickname ?? acct.name,
        managed: acct.billing_mode === "managed",
        can_create: acct.billing_mode === "managed" || own,
        days,
        pixels,
        note: acct.billing_mode !== "managed" && !own ? "This account is shared with Revora for viewing. Creating a dataset needs the account connected with full access." : undefined
      });
    }
    if (action === "create_dataset") {
      const existing = await g(`/act_${act}/adspixels?fields=id,name`, token);
      let p = (existing?.data ?? [])[0];
      if (p) {
        if (!acct.meta_pixel_id) await admin.from("ad_accounts").update({
          meta_pixel_id: p.id,
          pixel_name: p.name
        }).eq("id", acct.id);
        return json({
          ok: true,
          pixel_id: p.id,
          name: p.name,
          existing: true,
          note: "Meta allows one dataset per ad account, and this one already has it."
        });
      }
      const nm = String(b?.name ?? "").trim().slice(0, 60) || `${acct.nickname ?? acct.name ?? "Revora"} dataset`;
      const c = await g(`/act_${act}/adspixels`, token, "POST", {
        name: nm
      });
      await admin.from("ad_accounts").update({
        meta_pixel_id: c?.id,
        pixel_name: nm
      }).eq("id", acct.id);
      return json({
        ok: true,
        pixel_id: c?.id,
        name: nm
      });
    }
    if (action === "use_dataset") {
      const pid = String(b?.pixel_id ?? "");
      const list = await g(`/act_${act}/adspixels?fields=id,name`, token);
      const hit = (list?.data ?? []).find((p)=>String(p.id) === pid);
      if (!hit) return json({
        error: "That dataset is not linked to this ad account."
      }, 400);
      await admin.from("ad_accounts").update({
        meta_pixel_id: hit.id,
        pixel_name: hit.name
      }).eq("id", acct.id);
      return json({
        ok: true
      });
    }
    if (action === "attach_dataset") {
      if (!own) return json({ error: "This ad account is not connected with your own Meta login, so datasets in your business cannot be attached here." }, 400);
      const pid = String(b?.pixel_id ?? "").replace(/\D/g, ""), biz = String(b?.business_id ?? "").replace(/\D/g, "");
      if (!pid || !biz) return json({ error: "Pick a dataset first." }, 400);
      let found: any = null;
      try { found = (await businessDatasets(token, new Set())).find((x)=>x.id === pid && x.business_id === biz); } catch (e) { return json({ error: "Couldn't read your Meta business: " + String(e.message ?? e).slice(0, 160) }, 400); }
      if (!found) return json({ error: "That dataset is not in your Meta business." }, 400);
      try { await g(`/${pid}/shared_accounts`, token, "POST", { account_id: act, business: biz }); } catch (e) {
        return json({ error: "Meta would not share the dataset with this ad account: " + String(e.message ?? e).slice(0, 200) }, 400);
      }
      await admin.from("ad_accounts").update({ meta_pixel_id: pid, pixel_name: found.name }).eq("id", acct.id);
      return json({ ok: true, pixel_id: pid, name: found.name });
    }
    if (action === "quality") {
      const pid = String(b?.pixel_id ?? acct.meta_pixel_id ?? "");
      if (!/^\d+$/.test(pid)) return json({
        error: "Pick a dataset first."
      }, 400);
      const days = Math.min(Math.max(Number(b?.days) || 7, 1), 30);
      const start = Math.floor(Date.now() / 1000) - days * 86400;
      const keys = {};
      let total = 0;
      const ev = await g(`/${pid}/stats?aggregation=event&start_time=${start}`, token);
      for (const bucket of ev?.data ?? [])for (const e of bucket?.data ?? [])total += Number(e.count || 0);
      try {
        const k = await g(`/${pid}/stats?aggregation=pii_keys&start_time=${start}`, token);
        for (const bucket of k?.data ?? [])for (const e of bucket?.data ?? [])keys[String(e.value)] = (keys[String(e.value)] || 0) + Number(e.count || 0);
      } catch (e) {
        return json({
          ok: true,
          total,
          keys: {},
          days,
          unavailable: "Meta did not return customer-detail counts for this dataset."
        });
      }
      return json({
        ok: true,
        total,
        keys,
        days
      });
    }
    if (action === "conversions") {
      const r = await g(`/act_${act}/customconversions?fields=id,name,custom_event_type,rule,default_conversion_value,last_fired_time,is_archived,pixel&limit=50`, token);
      const items = (r?.data ?? []).filter((c)=>!c.is_archived).map((c)=>({
          id: c.id,
          name: c.name,
          type: c.custom_event_type,
          rule: c.rule,
          value: c.default_conversion_value ?? 0,
          last_fired_time: c.last_fired_time ?? null,
          pixel: c.pixel?.id ?? null
        }));
      return json({
        ok: true,
        items
      });
    }
    if (action === "conversion_create") {
      const name = String(b?.name ?? "").trim().slice(0, 100);
      const contains = String(b?.contains ?? "").trim().slice(0, 200);
      const TYPES = [
        "PURCHASE",
        "LEAD",
        "COMPLETE_REGISTRATION",
        "ADD_TO_CART",
        "INITIATED_CHECKOUT",
        "CONTENT_VIEW",
        "OTHER"
      ];
      const type = TYPES.includes(String(b?.type)) ? String(b.type) : "OTHER";
      const pid = String(b?.pixel_id ?? acct.meta_pixel_id ?? "");
      if (!name) return json({
        error: "Give the conversion a name."
      }, 400);
      if (!contains) return json({
        error: "Say which page address counts, for example thank-you."
      }, 400);
      if (!/^\d+$/.test(pid)) return json({
        error: "Pick a dataset first."
      }, 400);
      const body = {
        name,
        event_source_id: pid,
        custom_event_type: type,
        rule: JSON.stringify({
          url: {
            i_contains: contains
          }
        })
      };
      const val = Number(b?.value);
      if (val > 0) body.default_conversion_value = String(val);
      const r = await g(`/act_${act}/customconversions`, token, "POST", body);
      return json({
        ok: true,
        id: r?.id
      });
    }
    if (action === "test_event") {
      const pid = String(b?.pixel_id ?? acct.meta_pixel_id ?? "");
      const code = String(b?.test_code ?? "").trim();
      if (!/^\d+$/.test(pid)) return json({
        error: "Pick a dataset first."
      }, 400);
      if (!/^[A-Za-z0-9_-]{4,40}$/.test(code)) return json({
        error: "Paste the test code from Meta (Events Manager, Test events), for example TEST12345."
      }, 400);
      const ev = EVENTS.has(String(b?.event_name)) ? String(b.event_name) : "PageView";
      const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || undefined;
      const payload = {
        test_event_code: code,
        data: [
          {
            event_name: ev,
            event_time: Math.floor(Date.now() / 1000),
            event_id: `revora-test-${crypto.randomUUID()}`,
            action_source: "system_generated",
            user_data: {
              em: [
                await sha(`${me.id}@test.revora`)
              ],
              external_id: [
                await sha(me.id)
              ],
              client_user_agent: "Revora test event",
              ...ip ? {
                client_ip_address: ip
              } : {}
            },
            ...ev === "Purchase" ? {
              custom_data: {
                currency: "NGN",
                value: 1
              }
            } : {}
          }
        ]
      };
      const r = await g(`/${pid}/events`, token, "POST", JSON.stringify(payload));
      return json({
        ok: true,
        events_received: r?.events_received ?? 0,
        event_name: ev
      });
    }
    return json({
      error: "Unknown action."
    }, 400);
  } catch (e) {
    const msg = e.message;
    return json({
      error: /permission|OAuth|access/i.test(msg) ? `${msg} (This connection may not be allowed to do that. Connect Meta with full access, or do it in Meta's Events Manager.)` : msg
    }, 502);
  }
});
