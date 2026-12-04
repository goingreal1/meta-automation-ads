import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
const json = (o, status = 200)=>new Response(JSON.stringify(o), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    }
  });
const sum = (rows, k)=>(rows ?? []).reduce((t, r)=>t + Number(r[k] || 0), 0);
const count = async (table, f)=>{
  let q = db.from(table).select("id", {
    count: "exact",
    head: true
  });
  if (f) q = f(q);
  return (await q).count ?? 0;
};
Deno.serve(async (req)=>{
  if (req.method === "OPTIONS") return new Response("ok", {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey"
    }
  });
  try {
    const { data: u } = await db.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""));
    if (!u?.user) return json({
      error: "Not signed in"
    }, 401);
    const { data: pa } = await db.from("platform_admins").select("user_id").eq("user_id", u.user.id).maybeSingle();
    if (!pa) return json({
      error: "Not allowed."
    }, 403);
    const body = await req.json().catch(()=>({}));
    const action = body.action;
    const { data: companies } = await db.from("companies").select("id, name, plan, account_type, created_at, dedicated_account_number").order("created_at", {
      ascending: false
    }).limit(500);
    const coName = new Map((companies ?? []).map((c)=>[
        c.id,
        c.name
      ]));
    const { data: buyers } = await db.from("media_buyers").select("id, name, code, company_id, active, dedicated_account_number");
    const buyerName = new Map((buyers ?? []).map((b)=>[
        b.id,
        b.name
      ]));
    if (action === "overview") {
      const [users, managed, own, poolFree, poolSold, poolRetired] = await Promise.all([
        count("profiles"),
        count("ad_accounts", (q)=>q.eq("billing_mode", "managed")),
        count("ad_accounts", (q)=>q.neq("billing_mode", "managed")),
        count("sellable_ad_accounts", (q)=>q.eq("status", "available")),
        count("sellable_ad_accounts", (q)=>q.not("assigned_company_id", "is", null)),
        count("sellable_ad_accounts", (q)=>q.eq("status", "retired"))
      ]);
      const { data: tops } = await db.from("wallet_topups").select("amount_naira").eq("status", "confirmed");
      const { data: fees } = await db.from("wallet_adjustments").select("amount_naira").eq("reason", "ad_account_fee");
      const { data: earn } = await db.rpc("managed_earnings", {
        p_days: 30
      });
      const { data: accts } = await db.from("ad_accounts").select("id").eq("billing_mode", "managed");
      let spend = 0;
      for (const a of accts ?? []){
        const { data } = await db.rpc("account_billed_spend", {
          p_account: a.id
        });
        spend += Number(data ?? 0);
      }
      const { count: pendReq } = await db.from("wallet_requests").select("id", {
        count: "exact",
        head: true
      }).eq("status", "pending");
      return json({
        companies: (companies ?? []).length,
        users,
        buyers: (buyers ?? []).length,
        managed_accounts: managed,
        own_accounts: own,
        pool: {
          free: poolFree,
          sold: poolSold,
          retired: poolRetired
        },
        card_topups: sum(tops, "amount_naira"),
        account_fees: sum(fees, "amount_naira"),
        managed_spend_billed: spend,
        earnings_30d: {
          billed: sum(earn, "billed"),
          raw: sum(earn, "raw"),
          profit: sum(earn, "profit")
        },
        pending_wallet_requests: pendReq ?? 0
      });
    }
    if (action === "signups") {
      // Who signed up, which ad / page brought them, and the recording of their visit (matched by the recorder's visitor id).
      const days = Math.min(Math.max(Number(body.days) || 30, 1), 180), since = new Date(Date.now() - days * 86400_000).toISOString();
      const { data: rows } = await db.from("companies").select("id, name, created_at, signup_attribution").gte("created_at", since).order("created_at", { ascending: false }).limit(500);
      const list = rows ?? [];
      const ids = new Set<string>(), vids = new Set<string>();
      for (const c of list) {
        const a: any = c.signup_attribution ?? {}, src: any = a.last ?? a.first ?? {};
        if (src.utm_content) ids.add(String(src.utm_content)); if (src.utm_campaign) ids.add(String(src.utm_campaign)); if (a.vid) vids.add(String(a.vid));
      }
      const names = new Map<string, string>();
      if (ids.size) { const { data: lo } = await db.from("learn_objects").select("meta_id, name").in("meta_id", [...ids]); for (const o of lo ?? []) names.set(o.meta_id, o.name); }
      const sess = new Map<string, any[]>();
      if (vids.size) {
        const { data: ss } = await db.from("site_sessions").select("id, visitor_id, started_at, has_recording, page_slug").in("visitor_id", [...vids]).not("project_id", "is", null).order("started_at", { ascending: false }).limit(2000);
        for (const x of ss ?? []) { const k = String(x.visitor_id); sess.set(k, [...(sess.get(k) ?? []), x]); }
      }
      const out = list.map((c)=>{
        const a: any = c.signup_attribution ?? {}, src: any = a.last ?? a.first ?? {};
        const mine = (a.vid ? sess.get(String(a.vid)) : null) ?? [];
        const before = mine.filter((x)=>new Date(x.started_at) <= new Date(c.created_at));
        const pick = before.find((x)=>x.has_recording) ?? before[0] ?? mine.find((x)=>x.has_recording) ?? mine[0] ?? null;
        return {
          company_id: c.id, company: c.name, created_at: c.created_at,
          landing: a.landing ?? null, referrer: a.referrer ?? null,
          source: src.utm_source ?? null, campaign_id: src.utm_campaign ?? null, ad_id: src.utm_content ?? null,
          campaign: src.utm_campaign ? (names.get(String(src.utm_campaign)) ?? null) : null, ad: src.utm_content ? (names.get(String(src.utm_content)) ?? null) : null,
          from_ad: !!(src.utm_source === "facebook" || src.fbclid), session_id: pick?.id ?? null, has_recording: !!pick?.has_recording
        };
      });
      const byAd = new Map<string, any>();
      for (const r of out) if (r.from_ad) { const k = r.ad_id || r.campaign_id || "unknown"; const e = byAd.get(k) ?? { ad_id: r.ad_id, ad: r.ad, campaign: r.campaign, signups: 0 }; e.signups++; byAd.set(k, e); }
      return json({ days, total: out.length, from_ads: out.filter((r)=>r.from_ad).length, signups: out, by_ad: [...byAd.values()].sort((x, y)=>y.signups - x.signups) });
    }
    if (action === "companies") {
      const { data: profs } = await db.from("profiles").select("company_id, role");
      const { data: accts } = await db.from("ad_accounts").select("company_id, billing_mode");
      const rows = (companies ?? []).map((c)=>{
        const p = (profs ?? []).filter((x)=>x.company_id === c.id), a = (accts ?? []).filter((x)=>x.company_id === c.id);
        return {
          id: c.id,
          name: c.name,
          plan: c.plan,
          type: c.account_type,
          created_at: c.created_at,
          users: p.length,
          buyers: (buyers ?? []).filter((b)=>b.company_id === c.id).length,
          managed: a.filter((x)=>x.billing_mode === "managed").length,
          own: a.filter((x)=>x.billing_mode !== "managed").length
        };
      });
      return json({
        companies: rows
      });
    }
    if (action === "company") {
      const id = String(body.company_id ?? "");
      const { data: profs } = await db.from("profiles").select("id, display_name, role, media_buyer_id, created_at, whatsapp_number").eq("company_id", id);
      const people = [];
      for (const p of profs ?? []){
        const { data: au } = await db.auth.admin.getUserById(p.id);
        people.push({
          ...p,
          email: au?.user?.email ?? null,
          last_sign_in: au?.user?.last_sign_in_at ?? null,
          buyer: buyerName.get(p.media_buyer_id) ?? null
        });
      }
      const { data: accts } = await db.from("ad_accounts").select("id, nickname, name, meta_ad_account_id, status, billing_mode, media_buyer_id, fb_page_name, meta_pixel_id, created_at").eq("company_id", id);
      const accounts = [];
      for (const a of accts ?? []){
        const spent = a.billing_mode === "managed" ? Number((await db.rpc("account_billed_spend", {
          p_account: a.id
        })).data ?? 0) : null;
        accounts.push({
          ...a,
          buyer: buyerName.get(a.media_buyer_id) ?? null,
          billed_spend: spent
        });
      }
      const cb = Number((await db.rpc("company_wallet_balance", {
        p_company: id
      })).data ?? 0);
      const bw = [];
      for (const b of (buyers ?? []).filter((x)=>x.company_id === id))bw.push({
        id: b.id,
        name: b.name,
        wallet: Number((await db.rpc("buyer_wallet_balance", {
          p_buyer: b.id
        })).data ?? 0),
        payment_account: b.dedicated_account_number
      });
      return json({
        company: (companies ?? []).find((c)=>c.id === id) ?? null,
        people,
        accounts,
        company_wallet: cb,
        buyer_wallets: bw
      });
    }
    if (action === "accounts") {
      const { data: pool } = await db.from("sellable_ad_accounts").select("id, meta_ad_account_id, label, meta_name, status, assigned_company_id, assigned_at").order("created_at", {
        ascending: false
      }).limit(300);
      const { data: sold } = await db.from("ad_accounts").select("id, nickname, name, meta_ad_account_id, status, company_id, media_buyer_id, created_at, markup_pct").eq("billing_mode", "managed").order("created_at", {
        ascending: false
      }).limit(300);
      const rows = [];
      for (const a of sold ?? [])rows.push({
        ...a,
        company: coName.get(a.company_id) ?? "",
        buyer: buyerName.get(a.media_buyer_id) ?? null,
        billed_spend: Number((await db.rpc("account_billed_spend", {
          p_account: a.id
        })).data ?? 0)
      });
      return json({
        sold: rows,
        pool: (pool ?? []).map((p)=>({
            ...p,
            company: coName.get(p.assigned_company_id) ?? null
          }))
      });
    }
    if (action === "money") {
      const { data: tops } = await db.from("wallet_topups").select("id, company_id, media_buyer_id, amount_naira, status, channel, created_at").order("created_at", {
        ascending: false
      }).limit(60);
      const { data: reqs } = await db.from("wallet_requests").select("id, company_id, media_buyer_id, amount_naira, status, requested_at").order("requested_at", {
        ascending: false
      }).limit(40);
      const { data: adj } = await db.from("wallet_adjustments").select("id, company_id, media_buyer_id, amount_naira, reason, created_at").order("created_at", {
        ascending: false
      }).limit(60);
      const { data: wd } = await db.from("admin_withdrawals").select("id, company_id, amount_naira, status, created_at").order("created_at", {
        ascending: false
      }).limit(30);
      const decorate = (r)=>({
          ...r,
          company: coName.get(r.company_id) ?? "",
          buyer: buyerName.get(r.media_buyer_id) ?? null
        });
      const wallets = [];
      for (const b of buyers ?? [])wallets.push({
        company: coName.get(b.company_id) ?? "",
        buyer: b.name,
        wallet: Number((await db.rpc("buyer_wallet_balance", {
          p_buyer: b.id
        })).data ?? 0)
      });
      return json({
        topups: (tops ?? []).map(decorate),
        requests: (reqs ?? []).map(decorate),
        adjustments: (adj ?? []).map(decorate),
        withdrawals: (wd ?? []).map(decorate),
        buyer_wallets: wallets
      });
    }
    // Platform fees (what Revora charges on deposits, sends to Meta and wallet-to-wallet) and what they have earned.
    if (action === "fees") {
      const { data: fees } = await db.from("platform_fees").select("*").order("kind");
      return json({ fees: fees ?? [] });
    }
    if (action === "set_fees") {
      const rows = Array.isArray(body.fees) ? body.fees : [];
      const out = [];
      for (const f of rows) {
        if (!["deposit", "transfer", "wallet", "credit", "wallet_send", "wallet_receive"].includes(f?.kind)) continue;
        const n = (v, max)=>Math.min(Math.max(Number(v) || 0, 0), max);
        out.push({ kind: f.kind, enabled: !!f.enabled, pct: n(f.pct, 20), flat_naira: n(f.flat_naira, 100000), min_naira: n(f.min_naira, 100000), cap_naira: n(f.cap_naira, 1000000), payer: f.payer === "receiver" ? "receiver" : "sender", updated_at: new Date().toISOString(), updated_by: u.user.id });
      }
      if (!out.length) return json({ error: "Nothing to save." }, 400);
      const { error } = await db.from("platform_fees").upsert(out, { onConflict: "kind" });
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true });
    }
    if (action === "revenue") {
      const now = new Date(Date.now() + 3600_000), day0 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 3600_000);
      const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 3600_000), d30 = new Date(day0.getTime() - 29 * 86400_000);
      const { data: rows } = await db.from("fee_ledger").select("id, kind, company_id, media_buyer_id, amount_naira, fee_naira, paystack_cost_naira, ref, created_at").gte("created_at", d30.toISOString() < monthStart.toISOString() ? d30.toISOString() : monthStart.toISOString()).order("created_at", { ascending: false }).limit(5000);
      const all = rows ?? [];
      const inRange = (r, from)=>new Date(r.created_at) >= from;
      const tot = (list)=>list.reduce((t, r)=>t + Number(r.fee_naira || 0), 0);
      const cost = (list)=>list.reduce((t, r)=>t + Number(r.paystack_cost_naira || 0), 0);
      const money = (list)=>({ paystack_cost: Math.round(cost(list) * 100) / 100, profit: Math.round((tot(list) - cost(list)) * 100) / 100 });
      const byKind = (list)=>({ deposit: tot(list.filter((r)=>r.kind === "deposit")), credit: tot(list.filter((r)=>r.kind === "credit")), transfer: tot(list.filter((r)=>r.kind === "transfer")), wallet: tot(list.filter((r)=>r.kind === "wallet" || r.kind === "wallet_send" || r.kind === "wallet_receive")) });
      const month = all.filter((r)=>inRange(r, monthStart)), last30 = all.filter((r)=>inRange(r, d30)), today = all.filter((r)=>inRange(r, day0));
      const perCo = new Map();
      for (const r of month) perCo.set(r.company_id, (perCo.get(r.company_id) ?? 0) + Number(r.fee_naira || 0));
      const days = [];
      for (let i = 29; i >= 0; i--) { const from = new Date(day0.getTime() - i * 86400_000), to = new Date(from.getTime() + 86400_000); days.push({ date: new Date(from.getTime() + 3600_000).toISOString().slice(0, 10), fees: tot(all.filter((r)=>{ const t = new Date(r.created_at); return t >= from && t < to; })) }); }
      return json({
        today: { total: tot(today), ...money(today), ...byKind(today) }, month: { total: tot(month), ...money(month), ...byKind(month), count: month.length }, last30: { total: tot(last30), ...money(last30), ...byKind(last30) },
        top_companies: [...perCo.entries()].sort((x, y)=>y[1] - x[1]).slice(0, 10).map(([id, fee])=>({ company: coName.get(id) ?? "—", fee })),
        days,
        recent: all.slice(0, 40).map((r)=>({ at: r.created_at, kind: r.kind, company: coName.get(r.company_id) ?? "—", buyer: buyerName.get(r.media_buyer_id) ?? null, amount: Number(r.amount_naira), paystack_cost: Number(r.paystack_cost_naira || 0), fee: Number(r.fee_naira) }))
      });
    }
    return json({
      error: "Unknown action"
    }, 400);
  } catch (e) {
    return json({
      error: e.message
    }, 500);
  }
});
