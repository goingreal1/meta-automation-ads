import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { money as fmtMoney } from "./autopilot.ts";
import { purgeSiteCache } from "../_shared/cfpurge.ts";
import { AREAS, cancelPending, cardFor, readSchedule, forModel, isReadOnly, queueWrite, registry, routeAreas, runExtra, runPending, extraTools, toOpenAI, toolsForAreas, callTool as bridgeCall } from "./bridge.ts";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";
const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info"
};
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS
    }
  });
}
function fmtNaira(n) {
  return "₦" + Math.round(n || 0).toLocaleString("en-NG");
}
const META_TOKEN_SHARED = Deno.env.get("META_ACCESS_TOKEN") ?? "";
const VERTICALS = {
  health_wellness: "Health & wellness: sell comfort, routine, energy and peace of mind, never cures. Hooks come from daily moments (morning, work, after meals, sleep). Proof = ingredients, how to use, NAFDAC number (only if in the record), customer experience. Objections: 'is it safe?', 'will it work for me?', 'is it original?'. Never diagnose, name diseases as promises, or show before/after.",
  beauty_skincare: "Beauty & skincare: sell the feeling and the routine (soft, glowing, confident), texture, scent, how it fits a busy day. Proof = ingredients, skin-type fit, how long a pack lasts, customer reviews if provided. Objections: 'will it suit my skin?', 'is it fake?', 'how long till I see change?'. Avoid unrealistic or overnight promises and negative comments about the viewer's body or skin.",
  food_drinks: "Food & drinks: make people hungry. Sensory words (smoky, crispy, hot, fresh), the moment (lunch break, weekend, family), freshness, portion, delivery time, hygiene. Proof = ingredients, kitchen, delivery area and time, bulk/party pricing. Objections: 'is it fresh?', 'will it reach me on time?', 'is it clean?'. Mention allergens where relevant.",
  fashion_clothing: "Fashion & clothing: sell the compliment and the occasion (owambe, office, date, Sunday service), fit, fabric, sizes, colours, how it looks on real bodies. Proof = size range, fabric, quick delivery, exchange policy if provided. Objections: 'will it fit?', 'is the colour the same?', 'will it fade or tear?'. Show variety and scarcity honestly (limited pieces).",
  shoes_bags: "Shoes & bags: sell comfort, durability, how it completes an outfit, sizes and colours. Proof = material, sole/stitching, size chart, wear-all-day comfort. Objections: 'is it original leather?', 'will my size fit?', 'will it last?'. Use scenes: standing all day, long commute, event night.",
  perfume_fragrance: "Perfume & fragrance: sell identity and memory without claiming to know the viewer. Describe notes in plain words (fresh, sweet, woody), longevity, occasions, gifting. Proof = notes, lasting hours (only if provided), bottle size. Objections: 'will it last?', 'is it original?', 'will I like the smell?'. Gifting and bundle hooks work well.",
  gadgets_electronics: "Gadgets & electronics: sell what it lets people do (battery all day, no more NEPA stress, faster work), specs in plain language, warranty and originality. Proof = specs, warranty, what's in the box, delivery and testing before payment. Objections: 'is it original?', 'what if it spoils?', 'can I test it?'. Compare to the annoying old way, not to brands.",
  home_living: "Home & living: sell how the home feels and the problem removed (clutter, heat, stress, cleaning time). Proof = size, material, easy setup, delivery and assembly. Objections: 'will it fit my space?', 'is it sturdy?', 'delivery damage?'.",
  baby_kids: "Baby & kids: parents want safe, easy and loved by the child. Calm, reassuring tone, never fear-based. Proof = material, age range, safety notes from the record. Objections: 'is it safe?', 'will my child like it?'. Avoid health claims about children.",
  agro_farm: "Agro & farm: sell yield, freshness, price per quantity and reliability. Proof = quantity, source, delivery or pick-up, bulk pricing. Objections: 'quality?', 'can I trust delivery?'. Plain, practical, numbers first.",
  services: "Services: sell the outcome and the process. Hooks come from the pain of the old way, a before/after in time or effort (not a guaranteed result), and clear next steps. Proof = process, timeline, what's included, past work if provided. Objections: 'is it worth it?', 'what if it fails?', 'who will do it?'. CTA = book, message or call.",
  courses_digital: "Courses & digital: sell the skill and the change in what the person can do, not the content list. Proof = what they will build, who it's for, time needed, support. Objections: 'will I finish?', 'is it for beginners?', 'is it worth the money?'. No income guarantees.",
  real_estate: "Real estate: sell the lifestyle and the security of the asset. Plain facts first: location, size, price, title/document status as provided, payment plan. Objections: 'is the title clean?', 'how do I inspect?'. Never invent documents or guarantees of returns.",
  other: "General business: work out what the customer is really buying, the situation they are in, and what stops them. Lead with the customer's moment, not the product."
};
const LANGUAGE_RULES = {
  pidgin_mix: "LANGUAGE: English with natural Nigerian Pidgin flavour mixed in where it makes the line stronger (not every line). Authentic, not a caricature. Keep it easy for any Nigerian to read.",
  english: "LANGUAGE: plain, warm Nigerian English. No Pidgin unless asked.",
  pidgin: "LANGUAGE: mostly Nigerian Pidgin, readable and natural, with simple English words where Pidgin would be unclear.",
  yoruba_mix: "LANGUAGE: English with light Yoruba expressions where natural. Keep spelling simple and correct.",
  igbo_mix: "LANGUAGE: English with light Igbo expressions where natural. Keep spelling simple and correct.",
  hausa_mix: "LANGUAGE: English with light Hausa expressions where natural. Keep spelling simple and correct."
};
const COPY_CRAFT = `COPY CRAFT (this is what separates a scroll-stopper from a boring ad):
LENGTH AND SHAPE: primary text is LONG-FORM but easy to read: usually 120-260 words, in short paragraphs of 1-2 lines with white space, rhythm that goes short, long, short, and every line earning its place. Not a wall of text, not a one-liner.
STRUCTURE: (1) HOOK: first 1-2 lines, visible before "See more"; it must stop the thumb. (2) RELATE: a scene the buyer recognises, in their words. (3) TURN: the moment things could be different, with the product as the answer. (4) DETAILS/PROOF: 3-6 concrete benefits or facts from the product record, as short lines or emoji bullets. (5) EASE: why ordering is safe and simple (pay on delivery, delivery area, quick reply), ONLY if true for this business. (6) ONE CALL TO ACTION with the exact next step.
HOOK TECHNIQUES (use a different one per ad): a specific number or detail; a scene ("It's 6pm in traffic and..."); a contrast (old way vs new way); a myth-bust; a confession or story opener (only if the story is supplied); a curiosity gap; a call-out of a SITUATION (never of a person's body, health, finances or identity); a question that names a moment; a local expression or Pidgin line that sounds like real talk; a time-bound or limited offer (only if real).
BANNED: "Are you tired of", "Say goodbye to", "game changer", "revolutionary", "unlock", "look no further", "in today's world", "we are pleased to", generic adjectives with no proof, shouting in capitals, more than 6 emojis.
HEADLINES: at most about 40 characters, benefit, curiosity or offer, not a repeat of the hook. DESCRIPTION: at most about 30 characters, a supporting fact.
EVERY LINE must be specific: a number, a sense, a moment or a proof. If a line could be about any product, rewrite it.`;
async function loadProfileBrief(companyId) {
  const { data: c } = await supabase.from("companies").select("name, account_type, business_types, sales_channels, fulfilment, description, team_size, buyers_count, monthly_ad_spend, copy_language, country").eq("id", companyId).maybeSingle();
  const types = c?.business_types ?? [];
  const lang = c?.copy_language && LANGUAGE_RULES[c.copy_language] ? c.copy_language : "pidgin_mix";
  const bits = [
    c?.description ? `About the business (their words): ${String(c.description).slice(0, 800)}` : "",
    types.length ? `Business type: ${types.join(", ").replace(/_/g, " ")}` : "",
    c?.sales_channels?.length ? `Sells via: ${c.sales_channels.join(", ").replace(/_/g, " ")}` : "",
    c?.fulfilment ? `Delivery: ${String(c.fulfilment).replace(/_/g, " ")}` : "",
    c?.account_type === "personal" ? "This is a single media buyer working on their own." : c?.team_size ? `Team size: ${c.team_size}${c?.buyers_count ? `, ${c.buyers_count} media buyers` : ""}` : "",
    c?.monthly_ad_spend ? `Monthly ad spend: ${String(c.monthly_ad_spend).replace(/_/g, " ")}` : ""
  ].filter(Boolean);
  const packs = types.map((t)=>VERTICALS[t]).filter(Boolean);
  const text = (bits.length ? bits.join("\n") + "\n" : "") + (packs.length ? `NICHE KNOWLEDGE (use it, do not recite it):
${packs.join("\n")}
` : "");
  return {
    text,
    language: lang,
    types
  };
}
async function buildBusinessBrief(companyId, companyName) {
  const [{ data: products }, { data: sites }, profile] = await Promise.all([
    supabase.from("products").select("product_name, default_order_value_naira, description, benefits, safety_notes, nafdac_reg_no, destination_type, is_active, landing_page_url").eq("company_id", companyId).order("is_active", {
      ascending: false
    }).limit(30),
    supabase.from("sites").select("name, slug, status").eq("company_id", companyId).limit(20),
    loadProfileBrief(companyId)
  ]);
  const clip = (t, n)=>{
    const s = String(t ?? "").replace(/\s+/g, " ").trim();
    return s.length > n ? s.slice(0, n) + "…" : s;
  };
  const lines = (products ?? []).map((p)=>{
    const bits = [
      `• ${p.product_name}${p.is_active === false ? " (inactive)" : ""}`,
      p.default_order_value_naira ? `price ${fmtNaira(Number(p.default_order_value_naira))}` : "",
      p.destination_type ? `sold via ${p.destination_type}` : "",
      p.description ? `about: ${clip(p.description, 400)}` : "",
      p.benefits ? `benefits: ${clip(p.benefits, 300)}` : "",
      p.safety_notes ? `safety notes: ${clip(p.safety_notes, 200)}` : "",
      p.nafdac_reg_no ? `NAFDAC no. ${p.nafdac_reg_no}` : ""
    ].filter(Boolean);
    return bits.join(" · ");
  });
  const siteLine = (sites ?? []).length ? `Websites: ${(sites ?? []).map((s)=>`${s.name} (${s.status})`).join(", ")}.` : "";
  const text = `BUSINESS: ${companyName}.
${profile.text}` + (lines.length ? `PRODUCTS (their own catalogue, the only products you may talk about as theirs):
${lines.join("\n")}` : "PRODUCTS: none added yet. If asked for ad copy, ask them to name the product, who it is for, and the price, or to add it under Products.") + (siteLine ? `
${siteLine}` : "");
  return {
    text,
    language: profile.language
  };
}
const PLAYBOOK = `HOW TO BE USEFUL FOR ANY BUSINESS (you already know this; nobody needs to teach you their niche):
- Work out the kind of business from the profile and products above and adapt your language, proof and tone to it and to Nigerian buyers. Never ask the user to write you instructions or a "system prompt".
- WRITING AD COPY (primary text, headlines, descriptions, hooks, CTAs): ALWAYS call write_ad_copy and show what it returns exactly as written, with at most one short line before it (which ad to test first and why). Do not write ad copy yourself, and do not shorten or rewrite its output. Pass the product name, the platform goal (WhatsApp or website) and any angle or language the person asked for.
- PRODUCT FIRST: before any ad copy be completely sure which product it is for. If the person names a product, use exactly that one; if they do not and there is more than one, ask. If write_ad_copy replies that it needs info, ask the person that one question, save their answer with save_product_facts, then try again. Never write copy for a product from the business type alone.
- RUNNING ADS FOR THEM (you are their personal senior media buyer): when they ask to launch ads, do it by conversation and cards. Order: (1) know the product (see PRODUCT FIRST); (2) ALWAYS ask, with ONE ask_questions card, anything the person has not already told you: what the campaign is for (sales, leads, traffic, engagement or awareness; default sales), where ads send people (their WEBSITE, a chat on WHATSAPP, MESSENGER or INSTAGRAM, or an Instant lead FORM inside Facebook/Instagram), whether each ad set has its own budget (ABO, default) or one shared campaign budget (CBO), daily budget, who should see it and where, how many ad sets and ads. If they want a test or a draft to show someone, create it with launch_paused true: it appears in Ads Manager PAUSED and spends nothing. Meta limits: a minimum age above 25 or a maximum below 65 is allowed (Revora turns Advantage+ audience off for it). Never assume a destination or budget, and never call plan_campaign until they have answered; (3) if they have not given copy, call write_ad_copy; (4) call show_creatives with the first ad's copy, then wait for their pick. Creatives are listed per product with every image and video (vault uploads AND the product photo); say how many of each exist and that none is a video if so. One creative can be reused in several ads, so 3 creatives can make 5 ads with different copy (use ads[]); (5) turn plain audience wishes into real targeting with search_audiences (interests, job types like business owners or students, cities) and Nigerian state names; (6) call plan_campaign. If they explicitly say to decide the structure, use: 3 ad sets (an interest audience, a broad audience, one more angle), 3 ads per ad set, the budget split by expected value. You can never launch: only their tap on Approve on the plan card launches, so never say anything is live until they tell you it is. Use check_pixel for any question about the pixel or tracking.
- EXPLAINING RESULTS: never dump a list of metrics. Start with a one-sentence answer, then explain in plain words what the few numbers that matter mean (spend, results, cost per result against their target), then call review_ads_card for the Keep, Watch and Stop groups with real ids and tap buttons. Do not repeat the card's contents in text. Judge ads only after about 2 to 3 times the target cost per result in spend. To scale a winner: raise budget 20 percent, or duplicate it into the same campaign (the winner keeps running and the copy goes live; never kill a winner). A BAD ad is relaunched: offer duplicate (a fresh live copy) and the old one is switched off in the same tap. Only bad ads are ever stopped.
- Use only facts from the product record or what the user told you. Never invent claims, testimonials, numbers, discounts or registration numbers.
- META AD POLICY: no guaranteed results; no before-and-after claims for body, weight or skin; no implying you know a person's health, body, finances or identity; no medical cures; no shocking or misleading claims; no fake urgency. Health and wellness copy talks about support, comfort and experience, not cures.
- ADVICE: when asked what to do (launch, kill, scale, budget, testing), give a clear recommendation first, then the reason in a sentence or two with the real numbers. If the data needed is not available, say so and say how to get it. Test one change at a time; give each new creative about 2-3 times the target cost per result in spend before judging; scale winners gradually.
- If they ask for a different language or tone in chat (for example "write it in full Pidgin" or "in Yoruba"), do that for that request.
- Ask at most one short clarifying question, and only when you truly cannot proceed.`;
const norm = (t)=>String(t ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function adCopyFromCreative(cr) {
  const ld = cr?.object_story_spec?.link_data ?? cr?.object_story_spec?.video_data ?? {};
  const afs = cr?.asset_feed_spec ?? {};
  const text = String(cr?.body ?? ld.message ?? ld.description ?? afs?.bodies?.[0]?.text ?? "").trim();
  const headline = String(cr?.title ?? ld.name ?? ld.title ?? afs?.titles?.[0]?.text ?? "").trim();
  const description = String(ld.link_description ?? afs?.descriptions?.[0]?.text ?? "").trim();
  return {
    text,
    headline,
    description
  };
}
async function getCopyExamples(ctx, productName = "") {
  const out = {
    winners: [],
    losers: [],
    others: [],
    source: "none"
  };
  const clip = (t, n)=>t.length > n ? t.slice(0, n) + "…" : t;
  try {
    if (ctx.account && [
      "owner",
      "admin",
      "buyer"
    ].includes(ctx.role)) {
      const { data: acct } = await supabase.from("ad_accounts").select("meta_ad_account_id, meta_connection_id").eq("id", ctx.account.id).eq("company_id", ctx.companyId).maybeSingle();
      const actId = String(acct?.meta_ad_account_id ?? "").replace(/^act_/, "");
      if (/^\d+$/.test(actId)) {
        let token = META_TOKEN_SHARED;
        if (acct?.meta_connection_id) {
          const { data: conn } = await supabase.from("meta_connections").select("access_token, status").eq("id", acct.meta_connection_id).maybeSingle();
          if (conn?.status === "active" && conn.access_token) token = conn.access_token;
        }
        const fields = "id,name,effective_status,creative{body,title,object_story_spec,asset_feed_spec}";
        const [adsRes, perfRes] = await Promise.all([
          fetch(`https://graph.facebook.com/v21.0/act_${actId}/ads?fields=${encodeURIComponent(fields)}&limit=120&access_token=${token}`).then((r)=>r.json()).catch(()=>null),
          fetch(ADS_URL, {
            method: "POST",
            headers: {
              Authorization: ctx.authHeader,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              action: "list",
              ad_account_id: ctx.account.id,
              range: "last30"
            })
          }).then((r)=>r.json()).catch(()=>null)
        ]);
        const perf = new Map((perfRes?.ads ?? []).map((a)=>[
            String(a.id),
            a
          ]));
        const rows = [];
        for (const ad of adsRes?.data ?? []){
          const c = adCopyFromCreative(ad.creative);
          if (c.text.length < 40) continue;
          const m = perf.get(String(ad.id));
          const tgt = norm(productName);
          rows.push({
            text: clip(c.text, 1100),
            headline: c.headline,
            description: c.description,
            spend: m ? Number(m.spend) : null,
            cost: m?.cost_per_result != null ? Number(m.cost_per_result) : null,
            ctr: m?.ctr != null ? Number(m.ctr) : null,
            note: m?.kind === "purchase" ? "cost per purchase" : "cost per WhatsApp message",
            product: tgt && !norm(`${ad.name} ${c.headline} ${c.text}`).includes(tgt) ? "another product" : null,
            same: tgt ? norm(`${ad.name} ${c.headline} ${c.text}`).includes(tgt) : void 0
          });
        }
        const judged = rows.filter((r)=>r.spend != null && r.spend >= 1500 && r.same !== false);
        out.winners = judged.filter((r)=>r.cost != null).sort((a, b)=>a.cost - b.cost).slice(0, 5);
        const winSet = new Set(out.winners);
        out.losers = judged.filter((r)=>!winSet.has(r) && (r.cost == null || r.spend >= 3e3)).sort((a, b)=>(b.cost ?? 1e9) - (a.cost ?? 1e9)).slice(0, 3);
        out.others = rows.filter((r)=>!winSet.has(r) && !out.losers.includes(r)).sort((a, b)=>Number(b.same !== false) - Number(a.same !== false)).slice(0, 4);
        if (rows.length) out.source = "this ad account";
      }
    }
  } catch (_e) {}
  if (out.winners.length + out.others.length < 3) {
    const cols = "primary_text, headline, description, spend, cost_per_result, ctr, result_kind, product_name, media_buyer_id, source";
    const { data: lib } = await supabase.from("ad_library").select(cols).eq("company_id", ctx.companyId).neq("source", "ai_draft").order("cost_per_result", {
      ascending: true,
      nullsFirst: false
    }).limit(150).then((r)=>r).catch(()=>({
        data: []
      }));
    const target = norm(productName);
    const mine = (l)=>ctx.role === "buyer" ? l.media_buyer_id === ctx.mediaBuyerId ? 0 : 1 : 0;
    const rows = (lib ?? []).slice().sort((a, b)=>mine(a) - mine(b)).map((l)=>({
        text: clip(String(l.primary_text), 1100),
        headline: l.headline ?? "",
        description: l.description ?? "",
        spend: l.spend != null ? Number(l.spend) : null,
        cost: l.cost_per_result != null ? Number(l.cost_per_result) : null,
        ctr: l.ctr != null ? Number(l.ctr) : null,
        note: l.result_kind === "purchase" ? "cost per purchase" : "cost per WhatsApp message",
        product: l.product_name ?? null,
        same: !!target && (norm(l.product_name) === target || norm(l.primary_text).includes(target))
      }));
    const pool = target ? rows.filter((r)=>r.same) : rows;
    const judged = pool.filter((r)=>r.cost != null && (r.spend ?? 0) >= 1500);
    if (!out.winners.length) out.winners = judged.sort((a, b)=>a.cost - b.cost).slice(0, 5);
    const used = new Set(out.winners);
    if (!out.losers.length) out.losers = pool.filter((r)=>!used.has(r) && (r.spend ?? 0) >= 3e3 && (r.cost == null || r.cost > 0)).sort((a, b)=>(b.cost ?? 1e9) - (a.cost ?? 1e9)).slice(0, 3);
    out.others.push(...rows.filter((r)=>!used.has(r) && !out.losers.includes(r)).sort((a, b)=>Number(!!b.same) - Number(!!a.same)).slice(0, 4));
    if (rows.length && out.source === "none") out.source = "this seller's ad library";
  }
  if (out.winners.length < 2) {
    const { data: co } = await supabase.from("companies").select("business_types").eq("id", ctx.companyId).maybeSingle();
    const niche = (co?.business_types ?? [])[0];
    if (niche) {
      const { data: pool } = await supabase.from("ad_library").select("primary_text, headline, description, spend, cost_per_result, ctr, result_kind").eq("share_to_niche", true).eq("niche", niche).neq("company_id", ctx.companyId).gte("spend", 3e3).not("cost_per_result", "is", null).order("cost_per_result", {
        ascending: true
      }).limit(3).then((r)=>r).catch(()=>({
          data: []
        }));
      for (const l of pool ?? [])out.winners.push({
        text: clip(String(l.primary_text), 1100),
        headline: l.headline ?? "",
        description: l.description ?? "",
        spend: Number(l.spend),
        cost: Number(l.cost_per_result),
        ctr: l.ctr != null ? Number(l.ctr) : null,
        note: l.result_kind === "purchase" ? "cost per purchase" : "cost per WhatsApp message",
        product: "another seller's ad",
        same: false
      });
      if (pool?.length && out.source === "none") out.source = "proven ads in this niche";
    }
  }
  if (out.winners.length + out.others.length < 3) {
    const { data: saved } = await supabase.from("creatives").select("primary_text, headline").eq("company_id", ctx.companyId).order("created_at", {
      ascending: false
    }).limit(40).then((r)=>r).catch(()=>({
        data: []
      }));
    for (const s of saved ?? []){
      const t = String(s.primary_text ?? "").trim();
      if (t.length < 60) continue;
      out.others.push({
        text: clip(t, 1100),
        headline: String(s.headline ?? ""),
        description: "",
        spend: null,
        cost: null,
        ctr: null,
        note: "no results on file"
      });
      if (out.others.length >= 6) break;
    }
    if (out.others.length && out.source === "none") out.source = "the company's saved ads";
  }
  return out;
}
async function importLibrary(body, p) {
  const id = String(body?.ad_account_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Pick an ad account first.");
  let q = supabase.from("ad_accounts").select("id, meta_ad_account_id, meta_connection_id, media_buyer_id").eq("id", id).eq("company_id", p.companyId);
  if (p.role === "buyer") q = q.eq("media_buyer_id", p.mediaBuyerId);
  const { data: acct } = await q.maybeSingle();
  if (!acct) throw new Error("That ad account isn't yours.");
  const actId = String(acct.meta_ad_account_id ?? "").replace(/^act_/, "");
  if (!/^\d+$/.test(actId)) throw new Error("This ad account has no Meta ID.");
  let token = META_TOKEN_SHARED;
  if (acct.meta_connection_id) {
    const { data: conn } = await supabase.from("meta_connections").select("access_token, status").eq("id", acct.meta_connection_id).eq("company_id", p.companyId).maybeSingle();
    if (conn?.status === "active" && conn.access_token) token = conn.access_token;
  }
  const { data: co } = await supabase.from("companies").select("business_types").eq("id", p.companyId).maybeSingle();
  const niche = (co?.business_types ?? [])[0] ?? null;
  const { data: prods } = await supabase.from("products").select("id, product_name").eq("company_id", p.companyId);
  const productOf = (txt)=>{
    const t = norm(txt);
    const hit = (prods ?? []).filter((x)=>norm(x.product_name).length > 2 && t.includes(norm(x.product_name))).sort((a, b)=>b.product_name.length - a.product_name.length)[0];
    return hit ? {
      id: hit.id,
      name: hit.product_name
    } : null;
  };
  const share = body?.share_to_niche === true && [
    "owner",
    "admin"
  ].includes(p.role);
  const fields = "id,name,effective_status,creative{body,title,object_story_spec,asset_feed_spec},insights.date_preset(maximum){spend,ctr,actions,cost_per_action_type}";
  let url = `https://graph.facebook.com/v21.0/act_${actId}/ads?fields=${encodeURIComponent(fields)}&limit=50&access_token=${token}`;
  const rows = [];
  let seen = 0;
  for(let page = 0; url && page < 8; page++){
    const r = await fetch(url).then((x)=>x.json());
    if (r?.error) throw new Error("Meta: " + (r.error.message || "could not read the ads"));
    for (const ad of r.data ?? []){
      seen++;
      const c = adCopyFromCreative(ad.creative);
      if (c.text.length < 30) continue;
      const ins = ad.insights?.data?.[0];
      const acts = ins?.actions ?? [];
      const get = (t)=>acts.find((a)=>t.includes(a.action_type));
      const buy = get([
        "purchase",
        "offsite_conversion.fb_pixel_purchase"
      ]);
      const msg = get([
        "onsite_conversion.messaging_conversation_started_7d"
      ]);
      const hit = buy ?? msg;
      const kind = buy ? "purchase" : msg ? "message" : null;
      const costRow = (ins?.cost_per_action_type ?? []).find((a)=>a.action_type === hit?.action_type);
      const prod = productOf(`${ad.name ?? ""} ${c.headline} ${c.text}`);
      rows.push({
        product_id: prod?.id ?? null,
        product_name: prod?.name ?? null,
        source: "meta_import",
        company_id: p.companyId,
        media_buyer_id: acct.media_buyer_id,
        ad_account_id: acct.id,
        meta_ad_id: String(ad.id),
        name: ad.name ?? null,
        primary_text: c.text,
        headline: c.headline || null,
        description: c.description || null,
        niche,
        effective_status: ad.effective_status ?? null,
        spend: ins?.spend != null ? Number(ins.spend) : null,
        results: hit ? Number(hit.value) : null,
        cost_per_result: costRow ? Number(costRow.value) : null,
        ctr: ins?.ctr != null ? Number(ins.ctr) : null,
        result_kind: kind,
        share_to_niche: share,
        imported_at: /* @__PURE__ */ new Date().toISOString()
      });
    }
    url = r?.paging?.next ?? null;
  }
  if (rows.length) {
    const { error } = await supabase.from("ad_library").upsert(rows, {
      onConflict: "company_id,meta_ad_id"
    });
    if (error) throw new Error("Could not save: " + error.message);
  }
  return {
    imported: rows.length,
    scanned: seen,
    with_results: rows.filter((r)=>r.cost_per_result != null).length,
    shared: share
  };
}
async function saveCopy(body, p) {
  const md = String(body?.raw_markdown ?? "").slice(0, 2e4);
  if (!md.trim()) throw new Error("Nothing to save.");
  const { data: prods } = await supabase.from("products").select("id, product_name").eq("company_id", p.companyId);
  const { data: co } = await supabase.from("companies").select("business_types").eq("id", p.companyId).maybeSingle();
  const chunks = md.split(/^#{2,3}\s*Ad\s*\d+[^\n]*$/mi).slice(1);
  const rows = [];
  for (const ch of chunks.length ? chunks : [
    md
  ]){
    const code = ch.match(/```[a-z]*\n([\s\S]*?)```/i);
    const primary = (code ? code[1] : "").trim();
    if (primary.length < 30) continue;
    const hl = ch.match(/\*\*Headlines?:\*\*\s*([\s\S]*?)(?:\n\s*\*\*|$)/i);
    const headline = hl ? hl[1].split("\n").map((x)=>x.replace(/^[\s\-*\d.)]+/, "").trim()).find(Boolean) ?? "" : "";
    const ds = ch.match(/\*\*Description:\*\*\s*(.+)/i);
    const t = norm(ch);
    const prod = (prods ?? []).filter((x)=>norm(x.product_name).length > 2 && t.includes(norm(x.product_name))).sort((a, b)=>b.product_name.length - a.product_name.length)[0];
    rows.push({
      company_id: p.companyId,
      media_buyer_id: p.mediaBuyerId,
      meta_ad_id: "saved-" + crypto.randomUUID(),
      name: "Saved from the assistant",
      primary_text: primary,
      headline: headline.slice(0, 200) || null,
      description: ds ? ds[1].trim().slice(0, 200) : null,
      niche: (co?.business_types ?? [])[0] ?? null,
      source: "saved",
      product_id: prod?.id ?? null,
      product_name: prod?.product_name ?? null,
      share_to_niche: false
    });
  }
  if (!rows.length) throw new Error("I couldn't find ad copy in that message.");
  const { error } = await supabase.from("ad_library").insert(rows);
  if (error) throw new Error("Could not save: " + error.message);
  return {
    saved: rows.length,
    products: [
      ...new Set(rows.map((r)=>r.product_name).filter(Boolean))
    ]
  };
}
const AM = (auth, body)=>fetch(ADS_URL, {
    method: "POST",
    headers: {
      Authorization: auth,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  }).then((r)=>r.json()).catch(()=>null);
const GRAPH = "https://graph.facebook.com/v21.0";
async function tokenForAccount(acct, companyId) {
  if (acct?.meta_connection_id) {
    const { data: conn } = await supabase.from("meta_connections").select("access_token, status").eq("id", acct.meta_connection_id).eq("company_id", companyId).maybeSingle();
    if (conn?.status === "active" && conn.access_token) return conn.access_token;
  }
  return META_TOKEN_SHARED;
}
function askQuestionsTool(args, ctx) {
  const qs = (Array.isArray(args?.questions) ? args.questions : []).slice(0, 4).map((q, i)=>({
      id: String(q?.id || `q${i + 1}`).slice(0, 30),
      label: String(q?.label || "").slice(0, 160),
      options: (Array.isArray(q?.options) ? q.options : []).map((o)=>String(o).slice(0, 60)).slice(0, 8),
      multi: q?.multi === true,
      recommended: q?.recommended ? String(q.recommended).slice(0, 60) : null
    })).filter((q)=>q.label && q.options.length >= 2);
  if (!qs.length) return {
    error: "Each question needs a label and at least two options."
  };
  ctx.cards.push({
    type: "questions",
    title: String(args?.title || "A few quick questions").slice(0, 80),
    subtitle: String(args?.subtitle || "Tap to answer. You can change anything later.").slice(0, 120),
    questions: qs
  });
  return {
    ok: true,
    note: "The question card is on screen. Write ONE short line before it, then stop and wait for their answers. Do not ask the same questions in text."
  };
}
const productKey = (n)=>String(n ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
async function loadCreativeLibrary(companyId, productName) {
  const key = productKey(productName);
  const { data } = await supabase.from("creative_library").select("library_id, source, product_id, product_name, product_key, kind, url, name, times_used, last_uploaded").eq("company_id", companyId).limit(500);
  const seen = /* @__PURE__ */ new Set();
  const rows = [];
  for (const r of (data ?? []).slice().sort((a, b)=>(key && b.product_key === key ? 1 : 0) - (key && a.product_key === key ? 1 : 0) || String(b.last_uploaded).localeCompare(String(a.last_uploaded)))){
    if (!/^https:\/\//.test(String(r.url)) || seen.has(r.url)) continue;
    seen.add(r.url);
    rows.push({
      id: r.library_id,
      url: r.url,
      type: r.kind,
      name: r.name,
      source: r.source,
      product: r.product_name ?? null,
      match: !!key && r.product_key === key,
      times_used: r.times_used ?? 0
    });
  }
  return rows;
}
async function showCreativesTool(args, ctx) {
  const all = await loadCreativeLibrary(ctx.companyId, args?.product_name);
  const hasName = !!productKey(args?.product_name);
  const assets = [
    ...all.filter((a)=>a.match),
    ...all.filter((a)=>!a.match)
  ].slice(0, 24);
  const matched = assets.filter((a)=>a.match);
  ctx.cards.push({
    type: "creatives",
    product: String(args?.product_name || "").slice(0, 80),
    assets,
    preselect: matched.slice(0, 6).map((a)=>a.id),
    copy: {
      primary_text: String(args?.primary_text || "").slice(0, 2e3),
      headline: String(args?.headline || "").slice(0, 200),
      description: String(args?.description || "").slice(0, 200)
    }
  });
  return {
    ok: true,
    found: assets.length,
    for_this_product: hasName ? {
      images: matched.filter((a)=>a.type === "image").length,
      videos: matched.filter((a)=>a.type === "video").length,
      items: matched.map((a)=>({
          id: a.id,
          type: a.type,
          source: a.source,
          name: a.name
        }))
    } : void 0,
    note: "The creative card is on screen. It lists EVERY image and video for this product, including the product photo. State the exact counts in plain words (e.g. 3 vault images + 1 product photo, no video) and say when there is no video. A creative may be reused across several ads. Write one short line, then stop and wait for their choice."
  };
}
async function searchAudiencesTool(args, ctx) {
  if (!ctx.account) return {
    error: "No ad account is selected."
  };
  const r = await AM(ctx.authHeader, {
    action: "targeting_search",
    ad_account_id: ctx.account.id,
    q: String(args?.query || ""),
    kind: args?.kind === "city" ? "city" : "interest"
  });
  if (!r?.ok) return {
    error: r?.error || "Search failed."
  };
  return {
    results: (r.results || []).slice(0, 10),
    note: "Use the id and name exactly as returned when planning."
  };
}
async function estimateReachTool(args, ctx) {
  if (!ctx.account) return {
    error: "No ad account is selected."
  };
  const r = await AM(ctx.authHeader, {
    action: "reach_estimate",
    ad_account_id: ctx.account.id,
    states: args?.states,
    cities: args?.cities,
    interests: args?.interests,
    age_min: args?.age_min,
    age_max: args?.age_max,
    gender: args?.gender
  });
  if (!r?.ok) return {
    error: r?.error || "Meta could not estimate that."
  };
  return {
    people_lower: r.lower,
    people_upper: r.upper,
    ready: r.ready
  };
}
async function checkPixelTool(ctx) {
  if (!ctx.account) return {
    error: "No ad account is selected."
  };
  const { data: acct } = await supabase.from("ad_accounts").select("meta_pixel_id, meta_connection_id, pixel_name").eq("id", ctx.account.id).eq("company_id", ctx.companyId).maybeSingle();
  const pixel = String(acct?.meta_pixel_id ?? "").match(/\d+/)?.[0];
  if (!pixel) return {
    connected: false,
    note: "No pixel is saved on this ad account. It can be set in Settings, Ad accounts."
  };
  const token = await tokenForAccount(acct, ctx.companyId);
  const info = await fetch(`${GRAPH}/${pixel}?fields=name,last_fired_time,is_unavailable&access_token=${token}`).then((r)=>r.json()).catch(()=>null);
  if (info?.error) return {
    connected: true,
    pixel_id: pixel,
    error: "Meta would not show this pixel with the saved login: " + String(info.error.message).slice(0, 160)
  };
  const since = Math.floor(Date.now() / 1e3) - 7 * 86400;
  const st = await fetch(`${GRAPH}/${pixel}/stats?aggregation=event&start_time=${since}&access_token=${token}`).then((r)=>r.json()).catch(()=>null);
  const events = {};
  for (const bucket of st?.data ?? [])for (const e of bucket?.data ?? [])events[e.value] = (events[e.value] || 0) + Number(e.count || 0);
  const last = info?.last_fired_time ? new Date(info.last_fired_time) : null;
  const hoursAgo = last ? Math.round((Date.now() - last.getTime()) / 36e5) : null;
  const firing = hoursAgo != null && hoursAgo < 48;
  return {
    connected: true,
    pixel_id: pixel,
    name: info?.name ?? acct?.pixel_name ?? null,
    firing,
    last_fired_hours_ago: hoursAgo,
    events_last_7_days: events,
    purchase_events_last_7_days: events["Purchase"] ?? 0,
    verdict: firing ? events["Purchase"] ? "Pixel is firing and Purchase events are arriving." : "Pixel is firing, but no Purchase event in 7 days. Check the order form or the paid-purchase setting." : "Pixel has not fired in the last 2 days, so ads cannot optimise for orders until it does."
  };
}
const norm0 = (n)=>Math.max(0, Math.round(Number(n) || 0));
function whoText(a) {
  const g = a.gender === "female" ? "Women" : a.gender === "male" ? "Men" : "Everyone";
  const ints = (a.interests || []).map((i)=>i.name).slice(0, 3).join(", ");
  return `${g} ${a.age_min} to ${a.age_max}${ints ? `, ${ints}` : ""}`;
}
function whereText(a) {
  const p = [
    ...a.states || [],
    ...(a.cities || []).map((c)=>c.name)
  ];
  return p.length ? p.join(", ") : "All Nigeria";
}
const OBJ_MAP = {
  sales: "OUTCOME_SALES",
  leads: "OUTCOME_LEADS",
  traffic: "OUTCOME_TRAFFIC",
  engagement: "OUTCOME_ENGAGEMENT",
  awareness: "OUTCOME_AWARENESS"
};
const objName = (plan)=>String(plan.objective || "OUTCOME_SALES");
function planKind(plan) {
  const o = objName(plan);
  if (plan.destination === "form") return "Lead form (Instant form)";
  if (plan.destination === "website") return o === "OUTCOME_SALES" ? "Website orders" : o === "OUTCOME_LEADS" ? "Website leads" : o === "OUTCOME_TRAFFIC" ? "Website visits" : o === "OUTCOME_ENGAGEMENT" ? "Engagement" : "Awareness";
  const ch = plan.destination === "whatsapp" ? "WhatsApp" : plan.destination === "messenger" ? "Messenger" : "Instagram";
  return `${ch} messages${o === "OUTCOME_LEADS" ? " (leads)" : o === "OUTCOME_ENGAGEMENT" ? " (engagement)" : ""}`;
}
async function planCard(plan0, planId, ctx, estimate = true) {
  const plan = {
    ...plan0,
    asset_ids: Array.isArray(plan0.asset_ids) ? plan0.asset_ids : [],
    copies: Array.isArray(plan0.copies) ? plan0.copies : [],
    adsets: Array.isArray(plan0.adsets) ? plan0.adsets : []
  };
  const { data: opt } = await supabase.from("ai_plan_options").select("start_time, end_time").eq("plan_id", planId).maybeSingle().then((x)=>x, ()=>({
      data: null
    }));
  const rows = await Promise.all((plan.adsets || []).map(async (a)=>{
    let reach = null;
    if (estimate) {
      const r = await AM(ctx.authHeader, {
        action: "reach_estimate",
        ad_account_id: ctx.accountId,
        states: a.states,
        cities: a.cities,
        interests: a.interests,
        age_min: a.age_min,
        age_max: a.age_max,
        gender: a.gender,
        optimization_goal: plan.destination === "website" ? "LINK_CLICKS" : "CONVERSATIONS"
      });
      if (r?.ok && r.upper) reach = `${r.lower ? (r.lower / 1e6).toFixed(1) : "0"}M to ${(r.upper / 1e6).toFixed(1)}M`;
    }
    return {
      label: a.label,
      who: whoText(a),
      where: whereText(a),
      budget: a.budget_naira,
      reach,
      states: a.states || [],
      age_min: a.age_min,
      age_max: a.age_max
    };
  }));
  const total = rows.reduce((s, r)=>s + r.budget, 0);
  const { data: kr } = await supabase.from("kill_rules").select("kind, enabled, auto_kill, max_cost_per_result, min_spend").eq("profile_id", ctx.userId).limit(5).then((x)=>x, ()=>({
      data: []
    }));
  const wantKind = plan.destination === "website" ? "purchase" : "messaging";
  const ruleLabel = plan.destination === "website" ? "website purchase" : "message";
  const cbo = plan.budget_type === "cbo";
  const rule = (kr ?? []).find((r)=>r.enabled && r.kind === wantKind);
  const adsPerSet = Array.isArray(plan.ads) && plan.ads.length ? plan.ads.length : plan.asset_ids.length;
  return {
    type: "plan",
    plan_id: planId,
    status: "draft",
    title: `${plan.product_name} · ${planKind(plan)}`,
    summary: `1 campaign · ${rows.length} ad set${rows.length > 1 ? "s" : ""} · ${rows.length * adsPerSet} ads · ${fmtNaira(total)} a day${cbo ? " (one campaign budget, Meta shares it between ad sets)" : ""}${plan.launch_paused ? " · created PAUSED, nothing spends until you turn it on" : ""}`,
    adsets: rows,
    creatives: `${adsPerSet} ad${adsPerSet > 1 ? "s" : ""} per ad set from ${plan.asset_ids.length} creative${plan.asset_ids.length > 1 ? "s" : ""} and ${plan.copies.length} copy version${plan.copies.length > 1 ? "s" : ""}`,
    pixel: plan.pixel_ok === null ? null : plan.pixel_ok,
    rules: plan.destination === "website" && objName(plan) !== "OUTCOME_SALES" || plan.destination === "form" ? "Automatic kill rules only cover purchase and message campaigns. Watch this one by its cost per result." : rule ? `Your ${ruleLabel} kill rule: ${rule.auto_kill === false ? "flag" : "pause"} an ad when it passes ${fmtNaira(Number(rule.min_spend))} spend with cost per ${plan.destination === "website" ? "purchase" : "message"} above ${fmtNaira(Number(rule.max_cost_per_result))}.` : `No ${ruleLabel} kill rule set yet, so nothing will be paused automatically for this campaign. Set one in Settings.`,
    warnings: plan.warnings || [],
    campaign_name: plan.campaign_name,
    start_time: opt?.start_time ?? null,
    end_time: opt?.end_time ?? null,
    start_label: lagosWhen(opt?.start_time),
    end_label: lagosWhen(opt?.end_time)
  };
}
function lagosWhen(v) {
  return v ? new Date(v).toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit"
  }) + " (Nigeria time)" : null;
}
// A plan card for any draft in this company (plans made by the connected-assistant tools too).
async function planCardById(planId, p) {
  const { data: row } = await supabase.from("ai_plans").select("id, plan, status, user_id, ad_account_id").eq("id", planId).eq("company_id", p.companyId).maybeSingle();
  if (!row || row.status !== "draft") return null;
  if (p.role === "buyer" && row.user_id !== p.userId) return null;
  return await planCard(row.plan, row.id, {
    authHeader: p.authHeader,
    accountId: row.ad_account_id,
    companyId: p.companyId,
    userId: p.userId
  }, false);
}
async function planCampaignTool(args, ctx) {
  if (![
    "owner",
    "admin",
    "buyer"
  ].includes(ctx.role)) return {
    error: "Only owners, admins and media buyers can plan campaigns."
  };
  if (!ctx.account) return {
    error: "No ad account is selected. Ask the person to pick one at the top of the dashboard."
  };
  const pname = String(args?.product_name ?? "").trim();
  const { data: prods } = await supabase.from("products").select("id, product_name, whatsapp_number, landing_page_url").eq("company_id", ctx.companyId).ilike("product_name", `%${pname.replace(/[%_]/g, "")}%`).limit(5);
  const product = (prods ?? [])[0];
  if (!pname || !product) return {
    needs_info: true,
    message: "Which product is this campaign for? Ask, using their product names."
  };
  const { data: acct } = await supabase.from("ad_accounts").select("id, whatsapp_number, meta_pixel_id, fb_page_id, ig_user_id, balance_naira").eq("id", ctx.account.id).eq("company_id", ctx.companyId).maybeSingle();
  if (!acct) return {
    error: "That ad account is not available."
  };
  if (!acct.fb_page_id) return {
    needs_info: true,
    message: "This ad account has no Facebook page saved, so ads cannot be created. Tell the person to connect the page in Settings, Ad accounts."
  };
  if (![
    "website",
    "whatsapp",
    "messenger",
    "instagram",
    "form"
  ].includes(args?.destination)) return {
    needs_info: true,
    message: "Ask where people should go: their WEBSITE, a message chat on WHATSAPP, MESSENGER or INSTAGRAM, or an Instant (lead) FORM inside Facebook/Instagram. Do not assume."
  };
  if (args?.person_confirmed !== true) return {
    needs_info: true,
    message: "The person has not confirmed the setup yet. Ask (one ask_questions card) for anything missing: destination, daily budget per ad set, who to reach and where, and which creatives; then call again with person_confirmed true only if they said it."
  };
  const dest = args.destination;
  const objective = dest === "form" ? "OUTCOME_LEADS" : OBJ_MAP[String(args?.objective ?? "sales").toLowerCase()] ?? null;
  if (!objective) return {
    needs_info: true,
    message: "objective must be one of: sales, leads, traffic, engagement, awareness. Ask the person what the campaign is for if they have not said."
  };
  if (dest === "whatsapp" && objective !== "OUTCOME_SALES") return {
    needs_info: true,
    message: "WhatsApp campaigns run as Sales (people who message). Use objective sales, or pick website, messenger or instagram for other goals."
  };
  if (dest !== "website" && dest !== "form" && ![
    "OUTCOME_SALES",
    "OUTCOME_LEADS",
    "OUTCOME_ENGAGEMENT"
  ].includes(objective)) return {
    needs_info: true,
    message: "Message campaigns (Messenger, Instagram) can be sales, leads or engagement. For traffic or awareness use destination website."
  };
  if (dest === "instagram" && !acct.ig_user_id) return {
    needs_info: true,
    message: "This ad account has no Instagram account linked, so Instagram message ads cannot run. Call link_instagram to find the Instagram profile connected to the Page, or tell the person to connect it in Meta Business Suite, or use messenger or whatsapp."
  };
  const budgetType = args?.budget_type === "cbo" ? "cbo" : "abo";
  const wa = String(acct.whatsapp_number || product.whatsapp_number || "").replace(/[^\d]/g, "");
  const link = String(args?.landing_url || product.landing_page_url || "").trim();
  if (dest === "whatsapp" && !wa) return {
    needs_info: true,
    message: "No WhatsApp number is saved on this ad account or product. Ask which WhatsApp number people should message."
  };
  if (dest === "website" && !/^https:\/\//.test(link)) return {
    needs_info: true,
    message: "Need the website link people should land on. Ask for it."
  };
  const wanted = [
    ...new Set([
      ...Array.isArray(args?.asset_ids) ? args.asset_ids : [],
      ...Array.isArray(args?.ads) ? args.ads.map((x)=>x?.asset_id) : []
    ].map(String))
  ].slice(0, 12);
  const idMap = /* @__PURE__ */ new Map();
  const direct = wanted.filter((x)=>/^[0-9a-f-]{36}$/i.test(x));
  if (direct.length) {
    const { data: rows } = await supabase.from("creative_assets").select("id, public_url").eq("company_id", ctx.companyId).in("id", direct);
    for (const r of rows ?? [])idMap.set(r.id, r.id);
  }
  for (const tok of wanted.filter((x)=>/^product:[0-9a-f-]{36}:(photo|ad)$/i.test(x))){
    const [, pid, which] = tok.split(":");
    const { data: pr } = await supabase.from("products").select("id, product_name, product_image_url, ad_image_url").eq("id", pid).eq("company_id", ctx.companyId).maybeSingle();
    const url = which === "ad" ? pr?.ad_image_url : pr?.product_image_url;
    if (!pr || !/^https:\/\//.test(String(url ?? ""))) continue;
    const { data: ex } = await supabase.from("creative_assets").select("id").eq("company_id", ctx.companyId).eq("public_url", url).limit(1);
    let cid = ex?.[0]?.id;
    if (!cid) {
      const m = String(url).match(/\/object\/public\/creative-vault\/(.+)$/);
      const { data: ins } = await supabase.from("creative_assets").insert({
        file_name: `${pr.product_name} ${which === "ad" ? "ad image" : "photo"}`,
        storage_path: m ? decodeURIComponent(m[1]) : null,
        public_url: url,
        asset_type: "image",
        product_id: pr.id,
        company_id: ctx.companyId,
        uploaded_by: "ai_chat",
        test_status: "untested",
        uploaded_at: /* @__PURE__ */ new Date().toISOString()
      }).select("id").single();
      cid = ins?.id;
    }
    if (cid) idMap.set(tok, cid);
  }
  const resolve = (t)=>idMap.get(String(t));
  const assetIds = [
    .../* @__PURE__ */ new Set([
      ...idMap.values()
    ])
  ];
  if (!assetIds.length) return {
    needs_info: true,
    message: "No creatives chosen yet. Call show_creatives and wait for the person to choose."
  };
  const copies = (Array.isArray(args?.copies) ? args.copies : []).map((c)=>({
      primary_text: String(c?.primary_text || "").trim().slice(0, 2e3),
      headline: String(c?.headline || "").trim().slice(0, 200),
      description: String(c?.description || "").trim().slice(0, 200)
    })).filter((c)=>c.primary_text.length >= 30).slice(0, 8);
  if (!copies.length) return {
    needs_info: true,
    message: "No ad copy yet. Call write_ad_copy first (or use the copy the person chose) and pass it in copies."
  };
  let ads = (Array.isArray(args?.ads) ? args.ads : []).map((x)=>({
      asset_id: resolve(x?.asset_id),
      copy_index: Math.round(Number(x?.copy_index) || 0)
    })).filter((x)=>x.asset_id && x.copy_index >= 0 && x.copy_index < copies.length).slice(0, 12);
  if (Array.isArray(args?.ads) && args.ads.length && ads.length !== Math.min(args.ads.length, 12)) return {
    needs_info: true,
    message: `Some ads point to a creative or copy that does not exist (copy_index is 0 to ${copies.length - 1}). Fix the ads list and call again.`
  };
  if (!ads.length) ads = assetIds.map((id, j)=>({
      asset_id: id,
      copy_index: j % copies.length
    }));
  const adsets = (Array.isArray(args?.adsets) ? args.adsets : []).slice(0, 6).map((a, i)=>{
    const amin = Math.min(Math.max(Math.round(Number(a?.age_min) || 25), 18), 65);
    const amax = Math.min(Math.max(Math.round(Number(a?.age_max) || 55), amin), 65);
    return {
      label: String(a?.label || `Ad set ${i + 1}`).slice(0, 60),
      budget_naira: Math.min(Math.max(norm0(a?.budget_naira), 1500), 5e5),
      age_min: amin,
      age_max: amax,
      gender: [
        "all",
        "male",
        "female"
      ].includes(a?.gender) ? a.gender : "all",
      states: (Array.isArray(a?.states) ? a.states : []).map((s)=>String(s).replace(/ state$/i, "").trim()).filter(Boolean).slice(0, 12),
      cities: (Array.isArray(a?.cities) ? a.cities : []).filter((c)=>/^\d+$/.test(String(c?.key))).map((c)=>({
          key: String(c.key),
          name: String(c.name || ""),
          region: String(c.region || ""),
          radius: 17
        })).slice(0, 10),
      interests: (Array.isArray(a?.interests) ? a.interests : []).filter((x)=>/^\d+$/.test(String(x?.id))).map((x)=>({
          id: String(x.id),
          name: String(x.name || "")
        })).slice(0, 8)
    };
  });
  if (!adsets.length || (Array.isArray(args.adsets) ? args.adsets : []).some((a)=>!(Number(a?.budget_naira) >= 1500))) return {
    needs_info: true,
    message: "Every ad set needs a daily budget the person stated (at least ₦1,500; Meta needs about ₦1,300 to ₦1,400 a day per ad set). Ask for it; never pick one yourself."
  };
  const warnings = [];
  const total = adsets.reduce((s, a)=>s + a.budget_naira, 0);
  if (acct.balance_naira != null && Number(acct.balance_naira) < total) warnings.push(`The account balance is about ${fmtNaira(Number(acct.balance_naira))}, less than one day of this plan (${fmtNaira(total)}). Top up before launching.`);
  if (!acct.meta_pixel_id && dest === "website" && [
    "OUTCOME_SALES",
    "OUTCOME_LEADS"
  ].includes(objective)) warnings.push("No pixel is saved on this ad account, so this campaign cannot track results and Meta may refuse to launch it.");
  if (budgetType === "cbo" && adsets.length < 2) warnings.push("Campaign budget (CBO) shares one budget between ad sets, which only helps with 2 or more ad sets.");
  const plan = {
    product_id: product.id,
    product_name: product.product_name,
    ad_account_id: acct.id,
    destination: dest,
    objective,
    budget_type: budgetType,
    launch_paused: args?.launch_paused === true,
    lead_form_id: dest === "form" ? String(args?.lead_form_id ?? "").match(/\d+/)?.[0] ?? null : null,
    lead_form_name: dest === "form" ? String(args?.lead_form_name || "Revora Instant Form").slice(0, 100) : null,
    lead_form_fields: dest === "form" && Array.isArray(args?.lead_form_fields) ? args.lead_form_fields.slice(0, 6) : null,
    whatsapp_number: dest === "whatsapp" ? wa : null,
    landing_url: dest === "website" ? link : null,
    campaign_name: String(args?.campaign_name || `${product.product_name} ${/* @__PURE__ */ new Date().toISOString().slice(0, 10)}`).slice(0, 100),
    cta: String(args?.cta || (dest === "whatsapp" ? "WHATSAPP_MESSAGE" : dest === "messenger" ? "MESSAGE_PAGE" : dest === "instagram" ? "INSTAGRAM_MESSAGE" : dest === "form" || objective === "OUTCOME_LEADS" ? "SIGN_UP" : objective === "OUTCOME_SALES" ? "SHOP_NOW" : "LEARN_MORE")).slice(0, 40),
    asset_ids: assetIds,
    ads,
    copies,
    adsets,
    warnings,
    pixel_ok: dest === "website" && [
      "OUTCOME_SALES",
      "OUTCOME_LEADS"
    ].includes(objective) ? !!acct.meta_pixel_id : null
  };
  const { data: row, error } = await supabase.from("ai_plans").insert({
    company_id: ctx.companyId,
    user_id: ctx.userId,
    ad_account_id: acct.id,
    plan
  }).select("id").single();
  if (error || !row) return {
    error: "Could not save the plan: " + (error?.message ?? "unknown")
  };
  // Send the plan's videos to this ad account's Meta library now, in the background: by the time it is approved Meta has processed them.
  try {
    const vids = (Array.isArray(plan.asset_ids) ? plan.asset_ids : []).concat((Array.isArray(plan.ads) ? plan.ads : []).map((x)=>x?.asset_id)).filter(Boolean);
    if (vids.length) globalThis.EdgeRuntime?.waitUntil(fetch(`${SUPABASE_URL}/functions/v1/ai-auto-launch-tests`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SERVICE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        action: "prewarm",
        ad_account_id: acct.id,
        asset_ids: [
          ...new Set(vids)
        ]
      })
    }).catch(()=>{}));
  } catch (_) {}
  ctx.cards.push(await planCard(plan, row.id, {
    authHeader: ctx.authHeader,
    accountId: acct.id,
    companyId: ctx.companyId,
    userId: ctx.userId
  }));
  return {
    ok: true,
    plan_id: row.id,
    note: "The plan card is on screen with Approve, Edit and Cancel buttons. Write one or two sentences on why you chose this structure, then stop. You CANNOT launch: only the person's tap on Approve launches. Never say it is live."
  };
}
function reviewCardTool(args, ctx) {
  const clean = (arr)=>(Array.isArray(arr) ? arr : []).slice(0, 6).map((x)=>({
        id: /^\d+$/.test(String(x?.id)) ? String(x.id) : null,
        level: x?.level === "adset" ? "adset" : "ad",
        name: String(x?.name || "").slice(0, 80),
        why: String(x?.why || "").slice(0, 220),
        actions: (Array.isArray(x?.actions) ? x.actions : []).slice(0, 3).map((a)=>({
            kind: [
              "pause",
              "resume",
              "budget",
              "duplicate"
            ].includes(a?.kind) ? a.kind : null,
            label: String(a?.label || "").slice(0, 40),
            new_daily_budget: a?.new_daily_budget ? norm0(a.new_daily_budget) : null,
            current_daily_budget: a?.current_daily_budget ? norm0(a.current_daily_budget) : null
          })).filter((a)=>a.kind && a.label)
      }));
  ctx.cards.push({
    type: "review",
    account_id: ctx.account?.id ?? null,
    headline: String(args?.headline || "").slice(0, 160),
    keep: clean(args?.keep),
    watch: {
      count: norm0(args?.watch_count),
      note: String(args?.watch_note || "").slice(0, 200)
    },
    stop: clean(args?.stop)
  });
  return {
    ok: true,
    note: "The review card is on screen. Do not repeat its contents. Write the one-sentence answer and a short plain-words explanation of what the numbers mean (what you wrote as headline, total spend, results and cost per result against their target), then stop."
  };
}
// Meta's own /copies refuses ads whose creative still carries the retired "standard enhancements" field. Rebuild the ad by hand
// without that field: same name (+ Copy), same ad set (or a new one), same creative content.
async function graphJson(method, path, params, token) {
  const f = new URLSearchParams({
    ...params,
    access_token: token
  });
  const res = method === "GET" ? await fetch(`${GRAPH}/${path}?${f}`) : await fetch(`${GRAPH}/${path}`, {
    method: "POST",
    body: f
  });
  const j = await res.json().catch(()=>null);
  if (!j || j.error) throw new Error("Meta: " + String(j?.error?.error_user_msg || j?.error?.message || "request failed").slice(0, 200));
  return j;
}
async function copyAdByHand(adId, targetAdsetId, token, status, igUserId = null) {
  const ad = await graphJson("GET", adId, {
    fields: "name,adset_id,account_id,creative{id}"
  }, token);
  const cr = await graphJson("GET", ad.creative.id, {
    fields: "name,object_story_spec,asset_feed_spec,degrees_of_freedom_spec,url_tags,object_story_id,effective_object_story_id,instagram_user_id,call_to_action_type,instagram_actor_id"
  }, token);
  const dfs = cr.degrees_of_freedom_spec;
  if (dfs?.creative_features_spec) {
    delete dfs.creative_features_spec.standard_enhancements;
    if (!Object.keys(dfs.creative_features_spec).length) delete dfs.creative_features_spec;
  }
  const params = {
    name: `${cr.name || ad.name} copy ${Date.now() % 1e6}`
  };
  if (cr.object_story_spec) {
    params.object_story_spec = JSON.stringify(cr.object_story_spec);
    if (cr.asset_feed_spec) params.asset_feed_spec = JSON.stringify(cr.asset_feed_spec);
  } else if (cr.asset_feed_spec) params.asset_feed_spec = JSON.stringify(cr.asset_feed_spec);
  else if (cr.object_story_id || cr.effective_object_story_id) params.object_story_id = cr.object_story_id || cr.effective_object_story_id;
  else throw new Error("This ad's creative type cannot be copied automatically. Copy it in Ads Manager.");
  if (dfs && Object.keys(dfs).length) params.degrees_of_freedom_spec = JSON.stringify(dfs);
  if (cr.url_tags) params.url_tags = cr.url_tags;
  // Older ads were made without an Instagram identity; Meta now insists on one. Keep theirs, else use the account's linked one.
  const ig = cr.instagram_user_id || igUserId;
  if (ig && params.object_story_spec) {
    const oss = JSON.parse(params.object_story_spec);
    if (!oss.instagram_user_id) {
      oss.instagram_user_id = ig;
      params.object_story_spec = JSON.stringify(oss);
    }
  } else if (ig && !params.object_story_spec) params.instagram_user_id = ig;
  const act = String(ad.account_id).replace(/^act_/, "");
  const nc = await graphJson("POST", `act_${act}/adcreatives`, params, token);
  const na = await graphJson("POST", `act_${act}/ads`, {
    name: `${ad.name} - Copy`.slice(0, 400),
    adset_id: targetAdsetId || ad.adset_id,
    creative: JSON.stringify({
      creative_id: nc.id
    }),
    status
  }, token);
  return na.id;
}
const isEnhancementError = (r)=>/standard.?enhancement|deprecat|instagram account/i.test(String(r?.error?.error_user_msg || "") + " " + String(r?.error?.message || ""));
const COPY_NAMING = JSON.stringify({
  rename_suffix: " - Copy"
});
const metaWhy = (r)=>String(r?.error?.error_user_msg || r?.error?.message || "could not duplicate").slice(0, 200);
// The item (and the place the copy goes) must live in the chosen ad account: the token alone does not prove that.
async function mustBeInAccount(id, accountId, token) {
  const o = await graphJson("GET", id, {
    fields: "account_id"
  }, token);
  if (String(o.account_id) !== accountId) throw new Error("That item is not in this ad account.");
}
// One copy of one ad or ad set. parentId puts it in another ad set / campaign; empty keeps it beside the original.
async function copyAdOrAdSet(level, objectId, parentId, startLive, token, igUserId) {
  const form = new URLSearchParams({
    access_token: token,
    status_option: startLive ? "INHERITED_FROM_SOURCE" : "PAUSED",
    rename_options: COPY_NAMING
  });
  if (level === "adset") form.set("deep_copy", "true");
  if (parentId) form.set(level === "adset" ? "campaign_id" : "adset_id", parentId);
  const r = await fetch(`${GRAPH}/${objectId}/copies`, {
    method: "POST",
    body: form
  }).then((x)=>x.json()).catch(()=>null);
  let newId = null;
  let status = startLive ? "ACTIVE" : "PAUSED";
  if (r && isEnhancementError(r)) {
    // The hand-made copy must also keep what was off in the original switched off.
    const sourceOn = async (id)=>(await graphJson("GET", id, {
        fields: "status"
      }, token)).status === "ACTIVE";
    if (startLive && !await sourceOn(objectId)) status = "PAUSED";
    // Fallback: copy by hand without the retired field.
    if (level === "ad") newId = await copyAdByHand(objectId, parentId, token, status, igUserId);
    else {
      const sf = new URLSearchParams({
        access_token: token,
        status_option: "PAUSED",
        deep_copy: "false",
        rename_options: COPY_NAMING
      });
      if (parentId) sf.set("campaign_id", parentId);
      const sr = await fetch(`${GRAPH}/${objectId}/copies`, {
        method: "POST",
        body: sf
      }).then((x)=>x.json()).catch(()=>null);
      newId = sr?.copied_adset_id || sr?.ad_object_ids?.[0]?.copied_id || null;
      if (!newId) throw new Error("Meta: " + String(sr?.error?.error_user_msg || sr?.error?.message || "could not duplicate").slice(0, 200));
      const ads = await graphJson("GET", `${objectId}/ads`, {
        fields: "id,status",
        limit: "50"
      }, token);
      for (const a of ads.data ?? [])await copyAdByHand(a.id, newId, token, startLive && a.status === "ACTIVE" ? "ACTIVE" : "PAUSED", igUserId);
      if (status === "ACTIVE") await graphJson("POST", newId, {
        status: "ACTIVE"
      }, token).catch(()=>{});
    }
  } else {
    if (!r || r.error) throw new Error("Meta: " + metaWhy(r));
    newId = r.copied_ad_id || r.copied_adset_id || r.ad_object_ids?.[0]?.copied_id || null;
  }
  return newId;
}
// A whole campaign: copy the shell, then each ad set (with its ads) into it. Meta refuses big one-step deep copies.
// The new campaign stays paused until everything is inside, so a half-made copy can never spend.
async function copyCampaign(campaignId, startLive, token, igUserId) {
  const sets = await graphJson("GET", `${campaignId}/adsets`, {
    fields: "id,name,status",
    limit: "200"
  }, token);
  if (sets.paging?.next) throw new Error("This campaign has more than 200 ad sets. Copy it in Ads Manager.");
  const source = await graphJson("GET", campaignId, {
    fields: "status"
  }, token);
  const r = await fetch(`${GRAPH}/${campaignId}/copies`, {
    method: "POST",
    body: new URLSearchParams({
      access_token: token,
      status_option: "PAUSED",
      deep_copy: "false",
      rename_options: COPY_NAMING
    })
  }).then((x)=>x.json()).catch(()=>null);
  const newId = r?.copied_campaign_id || r?.ad_object_ids?.[0]?.copied_id || null;
  if (!newId) throw new Error("Meta: " + metaWhy(r));
  const failed = [];
  for (const s of sets.data ?? []){
    try {
      await copyAdOrAdSet("adset", s.id, newId, startLive, token, igUserId);
    } catch (e) {
      failed.push(`"${s.name}": ${e.message}`);
    }
  }
  if (failed.length) throw new Error(`The new campaign was made and left paused, but ${failed.length} ad set(s) could not be copied into it. Check it before turning it on. ${failed.join(" | ").slice(0, 300)}`);
  if (startLive && source.status === "ACTIVE") await graphJson("POST", newId, {
    status: "ACTIVE"
  }, token);
  return newId;
}
async function duplicateObject(body, p) {
  const level = [
    "campaign",
    "adset",
    "ad"
  ].includes(body?.level) ? body.level : null;
  if (!level) throw new Error("Choose a campaign, ad set or ad to duplicate.");
  const objectId = String(body?.object_id ?? "");
  if (!/^\d+$/.test(objectId)) throw new Error("Invalid id.");
  const parentId = level !== "campaign" && body?.target_id ? String(body.target_id) : null;
  if (parentId && !/^\d+$/.test(parentId)) throw new Error("Invalid place for the copy.");
  const copies = Math.min(Math.max(Math.floor(Number(body?.copies) || 1), 1), 5);
  let q = supabase.from("ad_accounts").select("id, meta_ad_account_id, meta_connection_id, media_buyer_id, ig_user_id").eq("id", String(body?.ad_account_id ?? "")).eq("company_id", p.companyId);
  if (p.role === "buyer") q = q.eq("media_buyer_id", p.mediaBuyerId);
  const { data: acct } = await q.maybeSingle();
  if (!acct) throw new Error("That ad account is not yours.");
  const token = await tokenForAccount(acct, p.companyId);
  const accountId = String(acct.meta_ad_account_id).replace(/^act_/, "");
  await mustBeInAccount(objectId, accountId, token);
  if (parentId) await mustBeInAccount(parentId, accountId, token);
  const startLive = body?.start_paused === false;
  const newIds = [];
  let stopped = null;
  for(let i = 0; i < copies; i++){
    try {
      newIds.push(level === "campaign" ? await copyCampaign(objectId, startLive, token, acct.ig_user_id || null) : await copyAdOrAdSet(level, objectId, parentId, startLive, token, acct.ig_user_id || null));
    } catch (e) {
      if (!newIds.length) throw e;
      stopped = e.message;
      break;
    }
  }
  await supabase.from("ad_kill_log").insert({
    company_id: p.companyId,
    ad_account_id: acct.id,
    level,
    meta_object_id: objectId,
    object_name: String(body?.object_name || ""),
    action: "duplicated",
    source: "ai_chat",
    reason: "Duplicated by the AI media buyer after the person tapped it"
  }).then(()=>{}, ()=>{});
  const how = startLive ? "Copied with the same on/off settings as the original." : "Copied as paused. Turn it on when you are ready.";
  return {
    ok: true,
    new_id: newIds[0],
    new_ids: newIds,
    note: stopped ? `Made ${newIds.length} of ${copies} copies. ${stopped}` : how,
    partial: !!stopped
  };
}
async function planAction(body, p) {
  if (![
    "owner",
    "admin",
    "buyer"
  ].includes(p.role)) throw new Error("Only owners, admins and media buyers can launch.");
  const { data: row } = await supabase.from("ai_plans").select("id, plan, status, user_id, ad_account_id").eq("id", String(body?.plan_id ?? "")).eq("company_id", p.companyId).maybeSingle();
  if (!row) throw new Error("That plan was not found.");
  if (row.user_id !== p.userId && ![
    "owner",
    "admin"
  ].includes(p.role)) throw new Error("This plan belongs to someone else.");
  const plan = row.plan;
  if (body.action === "cancel_plan") {
    await supabase.from("ai_plans").update({
      status: "cancelled"
    }).eq("id", row.id).eq("status", "draft");
    return {
      ok: true
    };
  }
  if (row.status !== "draft") throw new Error(row.status === "launched" ? "This plan is already launched." : "This plan can no longer be changed.");
  let q = supabase.from("ad_accounts").select("id, media_buyer_id").eq("id", row.ad_account_id).eq("company_id", p.companyId);
  if (p.role === "buyer") q = q.eq("media_buyer_id", p.mediaBuyerId);
  const { data: acct } = await q.maybeSingle();
  if (!acct) throw new Error("That ad account is not yours.");
  if (body.action === "update_plan") {
    const e = body.edits || {};
    if (typeof e.campaign_name === "string" && e.campaign_name.trim()) plan.campaign_name = e.campaign_name.trim().slice(0, 100);
    if (e.budget_type === "cbo" || e.budget_type === "abo") plan.budget_type = e.budget_type;
    if (typeof e.cta === "string" && /^[A-Z_]{3,30}$/.test(e.cta.trim().toUpperCase()) && ![
      "WHATSAPP_MESSAGE",
      "MESSAGE_PAGE",
      "INSTAGRAM_MESSAGE"
    ].includes(String(plan.cta))) plan.cta = e.cta.trim().toUpperCase();
    if (typeof e.launch_paused === "boolean") plan.launch_paused = e.launch_paused;
    if ("start_time" in e || "end_time" in e) {
      const sc = readSchedule({
        ..."start_time" in e ? {
          start_time: e.start_time ?? ""
        } : {},
        ..."end_time" in e ? {
          end_time: e.end_time ?? ""
        } : {}
      });
      if (sc.error) throw new Error(sc.error);
      const { data: cur } = await supabase.from("ai_plan_options").select("start_time, end_time").eq("plan_id", row.id).maybeSingle();
      await supabase.from("ai_plan_options").upsert({
        plan_id: row.id,
        company_id: p.companyId,
        start_time: sc.start === undefined ? cur?.start_time ?? null : sc.start,
        end_time: sc.end === undefined ? cur?.end_time ?? null : sc.end,
        updated_at: new Date().toISOString()
      });
    }
    (Array.isArray(e.adsets) ? e.adsets : []).forEach((ea, i)=>{
      const a = plan.adsets[i];
      if (!a) return;
      if (ea.budget_naira != null) a.budget_naira = Math.min(Math.max(norm0(ea.budget_naira), 1500), 5e5);
      if (ea.age_min != null) a.age_min = Math.min(Math.max(norm0(ea.age_min), 18), 65);
      if (ea.age_max != null) a.age_max = Math.min(Math.max(norm0(ea.age_max), a.age_min), 65);
      if (Array.isArray(ea.states)) a.states = ea.states.map((s)=>String(s).replace(/ state$/i, "").trim()).filter(Boolean).slice(0, 12);
      if (ea.remove === true && plan.adsets.length > 1) a.__remove = true;
    });
    plan.adsets = plan.adsets.filter((a)=>!a.__remove);
    await supabase.from("ai_plans").update({
      plan
    }).eq("id", row.id);
    return {
      ok: true,
      card: await planCard(plan, row.id, {
        authHeader: p.authHeader,
        accountId: acct.id,
        companyId: p.companyId,
        userId: p.userId
      })
    };
  }
  let claim = await supabase.from("ai_plans").update({
    status: "launching",
    launching_at: new Date().toISOString()
  }).eq("id", row.id).eq("status", "draft").select("id");
  // A launch that was cut off by the platform's time limit leaves the plan "launching" for ever. After 5 minutes nothing can still be running, so take it over.
  if (!claim.data?.length) claim = await supabase.from("ai_plans").update({
    status: "launching",
    launching_at: new Date().toISOString()
  }).eq("id", row.id).eq("status", "launching").or(`launching_at.is.null,launching_at.lt.${new Date(Date.now() - 5 * 60_000).toISOString()}`).select("id");
  if (!claim.data?.length) throw new Error("This plan is already being launched.");
  try {
    // A start time chosen on the card (or by the assistant) is passed on to the launcher, which creates the campaign scheduled.
    const { data: sched } = await supabase.from("ai_plan_options").select("start_time, end_time").eq("plan_id", row.id).maybeSingle();
    if (sched?.start_time && plan.launch_paused !== true) {
      if (Date.parse(sched.start_time) < Date.now() + 3 * 60_000) throw new Error("The start time you chose has already passed. Edit the plan and pick a later time, or clear it to start now.");
      plan.scheduled_for = sched.start_time;
      if (sched.end_time) plan.campaign_end_date = sched.end_time;
      await supabase.from("ai_plans").update({
        plan
      }).eq("id", row.id);
    }
    const { data: srcs } = await supabase.from("creative_assets").select("id, ad_account_id, file_name, storage_path, public_url, asset_type, meta_video_id, meta_image_hash, mechanism, format, meta_post_id, carousel_cards, feed_only").eq("company_id", p.companyId).in("id", plan.asset_ids);
    const planAds = Array.isArray(plan.ads) && plan.ads.length ? plan.ads : plan.asset_ids.map((id, j)=>({
        asset_id: id,
        copy_index: j % plan.copies.length
      }));
    const sources = planAds.map((x)=>(srcs ?? []).find((s)=>s.id === x.asset_id));
    if (!sources.length || sources.some((x)=>!x)) throw new Error("The chosen creatives are no longer available.");
    if (plan.destination === "form" && !plan.lead_form_id) {
      const fr = await fetch(`${SUPABASE_URL}/functions/v1/page-tools`, {
        method: "POST",
        headers: {
          Authorization: p.authHeader,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          action: "forms_create",
          ad_account_id: acct.id,
          name: plan.lead_form_name || "Revora Instant Form",
          fields: plan.lead_form_fields || void 0
        })
      }).then((x)=>x.json()).catch(()=>null);
      if (!fr?.ok || !fr.form_id) throw new Error("Could not create the lead form on the Page: " + (fr?.error || "no answer"));
      plan.lead_form_id = String(fr.form_id);
      await supabase.from("ai_plans").update({
        plan
      }).eq("id", row.id);
    }
    const batch = crypto.randomUUID();
    const ids = [];
    for(let i = 0; i < plan.adsets.length; i++){
      for(let j = 0; j < sources.length; j++){
        const s = sources[j], c = plan.copies[planAds[j].copy_index] ?? plan.copies[0];
        const { data: ins, error } = await supabase.from("creative_assets").insert({
          file_name: s.file_name,
          storage_path: s.storage_path,
          public_url: s.public_url,
          asset_type: s.asset_type,
          meta_post_id: s.meta_post_id ?? null,
          carousel_cards: s.carousel_cards ?? null,
          feed_only: s.feed_only === true,
          // a Meta video / image id only works in the ad account it was uploaded to
          meta_video_id: s.ad_account_id === acct.id ? s.meta_video_id ?? null : null,
          meta_image_hash: s.ad_account_id === acct.id ? s.meta_image_hash ?? null : null,
          mechanism: s.mechanism,
          format: s.format,
          primary_text: c.primary_text,
          headline: c.headline,
          description: c.description,
          cta_type: plan.cta,
          uploaded_by: "ai_chat",
          ad_account_id: acct.id,
          company_id: p.companyId,
          test_status: "untested",
          uploaded_at: /* @__PURE__ */ new Date().toISOString(),
          ad_set_sort_order: i,
          ad_name: `${plan.product_name} · ${plan.adsets[i].label} · Ad ${j + 1}`.slice(0, 120),
          product_id: plan.product_id,
          destination_type: plan.destination,
          whatsapp_number: plan.whatsapp_number,
          landing_page_url: plan.landing_url,
          campaign_name: plan.campaign_name,
          campaign_objective: plan.objective || "OUTCOME_SALES",
          budget_type: plan.budget_type === "cbo" ? "cbo" : "abo",
          launch_paused: plan.launch_paused === true,
          lead_form_id: plan.destination === "form" ? plan.lead_form_id : null,
          launch_batch_id: batch
        }).select("id").single();
        if (error || !ins) throw new Error("Could not stage an ad: " + (error?.message ?? "unknown"));
        ids.push(ins.id);
      }
    }
    const cfgs = plan.adsets.map((a, i)=>({
        creative_id: ids[0],
        company_id: p.companyId,
        label: a.label,
        budget_naira: a.budget_naira,
        age_min: a.age_min,
        age_max: a.age_max,
        gender: a.gender,
        geo_type: a.states.length || a.cities.length ? "states" : "nationwide",
        states: a.states.length ? a.states : null,
        cities: a.cities.length ? a.cities : null,
        interests: a.interests.length ? a.interests : null,
        sort_order: i,
        advantage_audience: !a.interests.length
      }));
    const { error: cErr } = await supabase.from("ad_set_configs").insert(cfgs);
    if (cErr) throw new Error("Could not save the ad sets: " + cErr.message);
    {
      const { data: first } = await supabase.from("creative_assets").select("ad_account_id").eq("id", ids[0]).maybeSingle();
      const { data: acc } = first?.ad_account_id ? await supabase.from("ad_accounts").select("billing_mode").eq("id", first.ad_account_id).maybeSingle() : {
        data: null
      };
      if (acc?.billing_mode === "managed") {
        const { data: w } = await supabase.rpc("account_wallet_balance", {
          p_account: first.ad_account_id
        });
        if (Number(w ?? 0) <= 0) throw new Error("The wallet for this ad account is empty, so this can't go live yet. Top up your wallet, then try again.");
      }
    }
    const res = await fetch(`${SUPABASE_URL}/functions/v1/ai-auto-launch-tests`, {
      method: "POST",
      headers: {
        Authorization: p.authHeader,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        creative_ids: ids
      })
    }).then((r)=>r.json()).catch(()=>null);
    if (!res || res.error) throw new Error(res?.error || "The launcher did not answer.");
    await supabase.from("ai_plans").update({
      status: "launched",
      launched_at: /* @__PURE__ */ new Date().toISOString(),
      result: res
    }).eq("id", row.id);
    return {
      ok: true,
      message: res.message || "Launched.",
      ads: ids.length,
      ad_sets: plan.adsets.length
    };
  } catch (e) {
    await supabase.from("ai_plans").update({
      status: "draft"
    }).eq("id", row.id);
    throw e;
  }
}
async function copyContextTool(args, ctx) {
  const name = String(args?.product_name ?? "").trim();
  const { data: all } = await supabase.from("products").select("product_name, default_order_value_naira, description, benefits, safety_notes, nafdac_reg_no, destination_type, is_active").eq("company_id", ctx.companyId);
  const q = norm(name);
  const product = (all ?? []).filter((x)=>q && (norm(x.product_name) === q || norm(x.product_name).includes(q) || q.includes(norm(x.product_name)))).sort((a, b)=>String(b.description ?? "").length + String(b.benefits ?? "").length - (String(a.description ?? "").length + String(a.benefits ?? "").length))[0];
  if (!product) return {
    needs_info: true,
    message: `No product called "${name}". Their products: ${[
      ...new Set((all ?? []).map((x)=>x.product_name))
    ].join(", ") || "none yet"}. Ask which one.`
  };
  const known = product.description || product.benefits;
  const prof = await loadProfileBrief(ctx.companyId);
  const ex = renderExamples(await getCopyExamples(ctx, product.product_name));
  return {
    product,
    product_facts_missing: !known,
    instructions: known ? "Write the ads yourself using ONLY these product facts. Every ad is about this one product. Never borrow another product's claims." : "The record has no description or benefits. Do NOT write copy yet. Ask the user what the product is, who it is for and its top 3 benefits, save them with save_product_facts, then call this again.",
    language_rule: LANGUAGE_RULES[prof.language],
    business_and_niche: prof.text,
    examples_from_their_own_ads: ex,
    craft_rules: COPY_CRAFT
  };
}
function renderExamples(ex) {
  const fmt = (e, i)=>`#${i + 1}${e.same === false ? ` [DIFFERENT PRODUCT${e.product && e.product !== "another product" ? ": " + e.product : ""}. Borrow rhythm and voice only, never its product, claims or words]` : ""}${e.cost != null ? ` (${e.note}: ${fmtNaira(e.cost)} on ${fmtNaira(e.spend ?? 0)} spend${e.ctr != null ? `, CTR ${e.ctr.toFixed(1)}%` : ""})` : ""}
Primary text: ${e.text}${e.headline ? `
Headline: ${e.headline}` : ""}${e.description ? `
Description: ${e.description}` : ""}`;
  const parts = [];
  if (ex.winners.length) parts.push(`ADS THAT WORKED FOR THIS SELLER (best results first). Study their voice, hooks, rhythm, length and what they promise. Write in this seller's own proven style. Never copy lines:
${ex.winners.map(fmt).join("\n\n")}`);
  if (ex.losers.length) parts.push(`ADS THAT DID NOT WORK (spent money, weak results). Avoid what made them flat:
${ex.losers.map(fmt).join("\n\n")}`);
  if (ex.others.length) parts.push(`OTHER ADS FROM THIS SELLER (no results available). Use only for tone (and for facts only if the ad is not marked DIFFERENT PRODUCT):
${ex.others.map(fmt).join("\n\n")}`);
  return parts.join("\n\n") || "No past ads found for this seller yet. Lean on the product record and the niche knowledge.";
}
async function callOpenAI(messages, temperature, maxTokens) {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gpt-4o",
      messages,
      temperature,
      max_tokens: maxTokens
    })
  });
  const o = await r.json();
  if (!r.ok) throw new Error(o?.error?.message || "AI request failed");
  return String(o?.choices?.[0]?.message?.content ?? "").trim();
}
async function writeAdCopy(args, ctx, brief) {
  const PCOLS = "id, product_name, default_order_value_naira, description, benefits, safety_notes, nafdac_reg_no, destination_type, landing_page_url, is_active";
  const productName = String(args?.product_name ?? "").trim();
  const { data: all } = await supabase.from("products").select(PCOLS).eq("company_id", ctx.companyId).order("is_active", {
    ascending: false
  });
  const names = [
    ...new Set((all ?? []).map((x)=>String(x.product_name)))
  ];
  let product = null;
  if (productName) {
    const q = norm(productName);
    const hits = (all ?? []).filter((x)=>norm(x.product_name) === q).concat((all ?? []).filter((x)=>norm(x.product_name) !== q && (norm(x.product_name).includes(q) || q.includes(norm(x.product_name)))));
    product = hits.sort((x, y)=>String(y.description ?? "").length + String(y.benefits ?? "").length - (String(x.description ?? "").length + String(x.benefits ?? "").length))[0] ?? null;
    if (!product && !args?.facts) return {
      needs_info: true,
      message: `I could not find a product called "${productName}" in this workspace. Ask which one they mean${names.length ? ` (their products: ${names.join(", ")})` : ""}, or ask them to tell you what it is. Do not write copy yet.`
    };
  } else if (!args?.facts) {
    const active = (all ?? []).filter((x)=>x.is_active !== false);
    if (active.length === 1) product = active[0];
    else return {
      needs_info: true,
      message: `Ask which product the ads are for${names.length ? ` (their products: ${names.join(", ")})` : ""}. Do not guess and do not write copy yet.`
    };
  }
  let known = "";
  if (product) {
    const bits = [
      product.description && `About: ${product.description}`,
      product.benefits && `Benefits: ${product.benefits}`,
      product.safety_notes && `Safety notes: ${product.safety_notes}`
    ].filter(Boolean);
    known = bits.join("\n");
    if (!known && !args?.facts) {
      const { data: past } = await supabase.from("ad_library").select("primary_text, headline").eq("company_id", ctx.companyId).ilike("product_name", product.product_name).neq("source", "ai_draft").limit(3);
      if (past?.length) known = "From the seller's own past ads for this product (treat as the truth about what it is):\n" + past.map((r)=>`- ${String(r.headline ?? "")} | ${String(r.primary_text).slice(0, 500)}`).join("\n");
    }
    if (!known && !args?.facts) return {
      needs_info: true,
      product: product.product_name,
      message: `The record for "${product.product_name}" has no description, benefits or past ads, so you do not know what it is. Do NOT write copy and do NOT guess from the business type. Ask the person ONE short message: what the product is, what it helps with, who it is for, and its top 3 benefits. When they answer, call save_product_facts and then write_ad_copy.`
    };
  }
  const goalFactsFromUser = args?.facts ? String(args.facts).slice(0, 1200) : "";
  const goal = args?.goal === "website" ? "website (people click through to order)" : "WhatsApp (people tap to chat and order)";
  const cta = args?.goal === "website" ? "Shop Now, Order Now or Learn More" : "Send message";
  const count = Math.min(Math.max(Number(args?.count) || 3, 1), 5);
  const langKey = typeof args?.language === "string" && LANGUAGE_RULES[args.language] ? args.language : brief.language;
  const langRule = typeof args?.language_note === "string" && args.language_note.trim() ? `LANGUAGE: ${String(args.language_note).slice(0, 200)}` : LANGUAGE_RULES[langKey];
  const examples = renderExamples(await getCopyExamples(ctx, product?.product_name ?? productName));
  const productText = `PRODUCT LOCK. Every ad is about this ONE product and nothing else:
NAME: ${product?.product_name ?? productName ?? "(from the person's facts)"}${product?.default_order_value_naira ? ` · price ${fmtNaira(Number(product.default_order_value_naira))}` : ""}
${known ? `WHAT WE KNOW:
${known}` : ""}${goalFactsFromUser ? `
TOLD BY THE PERSON IN CHAT:
${goalFactsFromUser}` : ""}${product?.nafdac_reg_no ? `
NAFDAC no.: ${product.nafdac_reg_no}` : ""}
The business may sell several kinds of products and the niche notes above are general. They NEVER decide what this product is. Only the facts above do. Do not mention, imply or borrow any other product, ingredient, body area or use (for example do not write about skin, cream or hair unless the facts say so). If something is not in the facts, leave it out or use a [placeholder].`;
  const ask = `Write ${count} complete Facebook/Instagram ads for the product below. Ad goal: ${goal}. ${args?.angle ? `Requested angle: ${String(args.angle).slice(0, 200)}.` : "Each ad uses a different angle and a different hook technique."} ${args?.notes ? `Extra notes: ${String(args.notes).slice(0, 400)}` : ""}`;
  const context = `${brief.text}

${productText}

${examples}

${COPY_CRAFT}

${langRule}

META POLICY: no guaranteed results; no before-and-after claims; never imply you know the viewer's health, body, finances or identity; no medical cures; no fake urgency; no invented facts, testimonials, discounts or registration numbers (use [placeholders] where a fact is missing).`;
  const draft = await callOpenAI([
    {
      role: "system",
      content: "You are a world-class direct-response copywriter for Nigerian online sellers. You write scroll-stopping, bouncy, catchy, hooky long-form ad copy that reads like a real person talking, not like an advert. " + context
    },
    {
      role: "user",
      content: `${ask}

First list 12 DIFFERENT hook lines (each uses a different technique) numbered H1-H12, no explanations. Then write the ${count} full ads. Each ad: "Hook options" (its chosen hook plus 2 alternates), "Primary text" (long-form per the craft rules), "Headline" (3 options), "Description", "CTA button" (${cta}).`
    }
  ], 0.95, 3200);
  const final = await callOpenAI([
    {
      role: "system",
      content: "You are a ruthless senior ad editor. You improve copy without losing its energy."
    },
    {
      role: "user",
      content: `${context}

Here are the drafts:

${draft}

EDIT THEM into the final version. Rules: keep ${count} ads. FIRST run a PRODUCT CHECK: every ad must be only about the locked product; delete or rewrite any sentence that mentions another product type, use, ingredient or body area not in the facts. Then, for each line ask "could this be about any product?" and rewrite if yes. Remove every banned phrase. Make hooks sharper and more specific, keep the long-form length and the bouncy rhythm, check every claim against the product record (remove anything not supported), fix any Meta policy risk, keep the language rule. Output ONLY this markdown for each ad, nothing else:

### Ad N: <angle name>
**Hook options:** (3 short lines, the first is the one used)
**Primary text:**
\`\`\`
<full primary text>
\`\`\`
**Headlines:** (3 options, about 40 characters each)
**Description:** <about 30 characters>
**CTA button:** ${cta}
**Why it should work:** <one sentence>`
    }
  ], 0.45, 3600);
  return {
    copy_markdown: final,
    note: "Show copy_markdown exactly as written. Do not rewrite or shorten it."
  };
}
const DATA_CACHE = new Map();
const BRIEF_CACHE = new Map();
// The small fast model decides which tool groups an unclear message needs. It never answers the person.
async function llmRoute(question, history) {
  try {
    const ctl = new AbortController();
    const t = setTimeout(()=>ctl.abort(), 2500);
    const recent = history.slice(-2).map((m)=>`${m.role}: ${String(m.content).slice(0, 300)}`).join("\n");
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      signal: ctl.signal,
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        max_tokens: 40,
        response_format: {
          type: "json_object"
        },
        messages: [
          {
            role: "system",
            content: `Pick which tool areas a message to an ads and orders assistant needs. Areas: autopilot (the AI team that runs ads for a product: start, status, approve, cancel), plans (campaign drafts, start time, ad sets, live ads, budgets), creatives (images, videos, vault), products (catalog, packages), pages (sales pages, websites, files), money (wallet, transfers, top ups, fund requests), orders (orders, leads, customers), social (posts), housing (properties, tours). Answer JSON only: {"areas":[...]} with 0 to 3 areas, [] for plain questions about numbers or chat.`
          },
          {
            role: "user",
            content: `${recent ? recent + "\n" : ""}message: ${question.slice(0, 500)}`
          }
        ]
      })
    });
    clearTimeout(t);
    const j = await r.json();
    const a = JSON.parse(j?.choices?.[0]?.message?.content || "{}").areas;
    return (Array.isArray(a) ? a : []).filter((x)=>AREAS.includes(x)).slice(0, 3);
  } catch  {
    return [];
  }
}
const STATUS_TEXT = {
  get_live_ads: "Checking your live ads…",
  get_ad_account_performance: "Reading your ad results…",
  query_data: "Looking that up…",
  list_ad_accounts: "Checking your ad accounts…",
  write_ad_copy: "Writing your ad copy…",
  plan_campaign: "Building your plan…",
  get_plan: "Reading your plan…",
  update_plan: "Preparing the change…",
  list_plans: "Looking at your drafts…",
  site_list_files: "Looking at the site files…",
  autopilot_status: "Checking on Autopilot…",
  start_autopilot: "Getting Autopilot ready…",
  approve_autopilot_launch: "Getting the launch ready to approve…",
  more_tools: "Getting the right tools…"
};
// reading tools that can safely run side by side in one step
const PARALLEL_SAFE = new Set([
  "get_live_ads",
  "get_ad_account_performance",
  "query_data",
  "list_ad_accounts",
  "get_wallet_balance",
  "get_product",
  "check_pixel",
  "search_audiences",
  "estimate_reach",
  "list_pending_fund_requests"
]);
Deno.serve(async (req)=>{
  if (req.method === "OPTIONS") return new Response("ok", {
    headers: CORS
  });
  if (req.method !== "POST") return json({
    error: "POST only"
  }, 405);
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({
    error: "Not signed in"
  }, 401);
  const { data: { user }, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !user) return json({
    error: "Not signed in"
  }, 401);
  const { data: profile } = await supabase.from("profiles").select("company_id, role, display_name, media_buyer_id, delivery_agent_id").eq("id", user.id).maybeSingle();
  if (!profile?.company_id) return json({
    error: "No company on this account yet"
  }, 400);
  let body = {};
  try {
    body = await req.json();
  } catch  {}
  if (body?.action === "import_library") {
    if (![
      "owner",
      "admin",
      "buyer"
    ].includes(profile.role)) return json({
      error: "Only owners, admins and buyers can import ads."
    }, 403);
    try {
      return json(await importLibrary(body, {
        companyId: profile.company_id,
        role: profile.role,
        mediaBuyerId: profile.media_buyer_id
      }));
    } catch (e) {
      return json({
        error: e.message
      }, 500);
    }
  }
  if (body?.action === "save_copy") {
    if (![
      "owner",
      "admin",
      "buyer"
    ].includes(profile.role)) return json({
      error: "Only owners, admins and buyers can save copy."
    }, 403);
    try {
      return json(await saveCopy(body, {
        companyId: profile.company_id,
        role: profile.role,
        mediaBuyerId: profile.media_buyer_id
      }));
    } catch (e) {
      return json({
        error: e.message
      }, 500);
    }
  }
  if ([
    "approve_plan",
    "update_plan",
    "cancel_plan"
  ].includes(body?.action)) {
    try {
      return json(await planAction(body, {
        companyId: profile.company_id,
        role: profile.role,
        mediaBuyerId: profile.media_buyer_id,
        userId: user.id,
        authHeader
      }));
    } catch (e) {
      return json({
        error: e.message
      }, 400);
    }
  }
  if (body?.action === "duplicate") {
    if (![
      "owner",
      "admin",
      "buyer"
    ].includes(profile.role)) return json({
      error: "Only owners, admins and buyers can duplicate ads."
    }, 403);
    try {
      return json(await duplicateObject(body, {
        companyId: profile.company_id,
        role: profile.role,
        mediaBuyerId: profile.media_buyer_id
      }));
    } catch (e) {
      return json({
        error: e.message
      }, 400);
    }
  }
  if (body?.action === "run_tool") {
    const ALLOWED = /* @__PURE__ */ new Set([
      "list_ad_accounts",
      "get_ad_account_performance",
      "get_live_ads",
      "query_data",
      "get_wallet_balance",
      "get_product",
      "check_pixel",
      "search_audiences",
      "estimate_reach",
      "show_creatives",
      "write_ad_copy",
      "get_copy_context",
      "save_product_facts",
      "plan_campaign"
    ]);
    const tool = String(body?.tool ?? "");
    if (!ALLOWED.has(tool)) return json({
      error: "That tool is not available here."
    }, 400);
    const rctx = {
      companyId: profile.company_id,
      role: profile.role,
      mediaBuyerId: profile.media_buyer_id,
      deliveryAgentId: profile.delivery_agent_id,
      userId: user.id,
      displayName: profile.display_name || "",
      authHeader,
      account: null,
      proposals: [],
      cards: []
    };
    const aid = typeof body?.ad_account_id === "string" ? body.ad_account_id : "";
    if (/^[0-9a-f-]{36}$/i.test(aid)) {
      let aq = supabase.from("ad_accounts").select("id, name, nickname, balance_naira, low_balance_threshold_naira, media_buyer_id").eq("id", aid).eq("company_id", rctx.companyId);
      if (rctx.role === "buyer") aq = aq.eq("media_buyer_id", rctx.mediaBuyerId);
      const { data: a } = await aq.maybeSingle();
      if (a) rctx.account = {
        id: a.id,
        name: a.nickname || a.name || a.id,
        balance: a.balance_naira ?? null,
        lowThreshold: a.low_balance_threshold_naira ?? null
      };
    }
    const targs = body?.args && typeof body.args === "object" ? body.args : {};
    try {
      let result;
      if (tool === "write_ad_copy") {
        if (!OPENAI_API_KEY) return json({
          error: "AI copy is not switched on."
        }, 400);
        const { data: cn } = await supabase.from("companies").select("name").eq("id", rctx.companyId).maybeSingle();
        const brief2 = await buildBusinessBrief(rctx.companyId, cn?.name || "the company");
        result = await writeAdCopy(targs, rctx, brief2);
      } else if (tool === "get_copy_context") result = await copyContextTool(targs, rctx);
      else result = await runTool(tool, targs, rctx);
      return json({
        result,
        cards: rctx.cards
      });
    } catch (e) {
      return json({
        error: e.message
      }, 500);
    }
  }
  if (body?.action === "tab_plans" || body?.action === "plan_card" || body?.action === "run_read") {
    // Read-only data for the Plans / Code / Projects tabs of the chat screen. Nothing here changes anything.
    if (![
      "owner",
      "admin",
      "buyer"
    ].includes(profile.role)) return json({
      error: "This is for owners, admins and buyers."
    }, 403);
    const tctx = {
      token,
      userId: user.id,
      email: user.email ?? null,
      companyId: profile.company_id,
      role: profile.role,
      mediaBuyerId: profile.media_buyer_id ?? null,
      displayName: profile.display_name || ""
    };
    if (body.action === "plan_card") {
      const card = await planCardById(String(body?.plan_id ?? ""), {
        companyId: tctx.companyId,
        role: tctx.role,
        userId: tctx.userId,
        authHeader
      }).catch(()=>null);
      return json(card ? {
        card
      } : {
        error: "That plan is not a draft any more."
      });
    }
    if (body.action === "run_read") {
      const regr = await registry();
      const def = regr.get(String(body?.tool ?? ""));
      if (!def || !isReadOnly(def) || def.group === "ai-team" && ![
        "owner",
        "admin"
      ].includes(tctx.role)) return json({
        error: "That cannot be read from here."
      }, 400);
      const out = await bridgeCall(def, body?.args && typeof body.args === "object" ? body.args : {}, tctx);
      const clean = out && typeof out === "object" && !Array.isArray(out) ? {
        ...out
      } : out;
      if (clean && typeof clean === "object") {
        delete clean.__images;
        delete clean.__meta;
      }
      return json({
        out: clean,
        card: cardFor(def, {}, clean)
      });
    }
    let pq = supabase.from("ai_plans").select("id, status, created_at, user_id, plan").eq("company_id", tctx.companyId).in("status", [
      "draft",
      "launched"
    ]).order("created_at", {
      ascending: false
    }).limit(40);
    if (tctx.role === "buyer") pq = pq.eq("user_id", tctx.userId);
    const { data: prs } = await pq;
    const ids = (prs ?? []).map((r)=>r.id);
    const { data: opts } = ids.length ? await supabase.from("ai_plan_options").select("plan_id, start_time, end_time").in("plan_id", ids) : {
      data: []
    };
    const om = new Map((opts ?? []).map((o)=>[
        o.plan_id,
        o
      ]));
    const now = Date.now();
    const rows = (prs ?? []).map((r)=>{
      const pl = r.plan ?? {};
      const o = om.get(r.id);
      const start = o?.start_time ?? pl.scheduled_for ?? null;
      const cur = String(pl.currency ?? "NGN").toUpperCase();
      const total = (pl.adsets ?? []).reduce((n, a)=>n + (Number(a?.budget_naira) || 0), 0);
      const ads = Array.isArray(pl.ads) && pl.ads.length ? pl.ads.length : (pl.asset_ids ?? []).length;
      return {
        id: r.id,
        status: r.status,
        name: pl.campaign_name ?? "Campaign",
        product: pl.product_name ?? "",
        start_time: start,
        start_label: lagosWhen(start),
        end_label: lagosWhen(o?.end_time ?? pl.campaign_end_date),
        budget: total ? `${fmtMoney(total, cur)} a day` : "",
        ad_sets: (pl.adsets ?? []).length,
        ads,
        paused: pl.launch_paused === true,
        group: r.status === "draft" ? "drafts" : start && Date.parse(start) > now ? "scheduled" : "live"
      };
    });
    return json({
      drafts: rows.filter((x)=>x.group === "drafts"),
      scheduled: rows.filter((x)=>x.group === "scheduled"),
      live: rows.filter((x)=>x.group === "live")
    });
  }
  if (body?.action === "queue_autopilot") {
    // A button on the Autopilot card: it only prepares a confirm card; the tap on that card is what runs it.
    if (![
      "owner",
      "admin"
    ].includes(profile.role)) return json({
      error: "Autopilot is for owners and admins."
    }, 403);
    const kind = String(body?.kind ?? "");
    if (![
      "approve_autopilot_launch",
      "cancel_autopilot",
      "retry_autopilot"
    ].includes(kind)) return json({
      error: "Unknown action."
    }, 400);
    const actx = {
      token,
      userId: user.id,
      email: user.email ?? null,
      companyId: profile.company_id,
      role: profile.role,
      mediaBuyerId: profile.media_buyer_id ?? null,
      displayName: profile.display_name || ""
    };
    const def = (await registry()).get(kind);
    const q = await queueWrite(supabase, def, {
      product: String(body?.product ?? "")
    }, actx);
    return json(q.card ? {
      card: q.card
    } : {
      error: q.result?.error || "Could not prepare it."
    });
  }
  if (body?.action === "queue_publish") {
    // The Publish button on a site card: it only prepares the confirm card; the person's tap on that card is what publishes.
    if (![
      "owner",
      "admin",
      "buyer"
    ].includes(profile.role)) return json({
      error: "Only owners, admins and buyers can publish."
    }, 403);
    const qctx = {
      token,
      userId: user.id,
      email: user.email ?? null,
      companyId: profile.company_id,
      role: profile.role,
      mediaBuyerId: profile.media_buyer_id ?? null,
      displayName: profile.display_name || ""
    };
    const siteId = String(body?.site_id ?? "");
    const { data: site } = await supabase.from("sites").select("id, company_id, settings").eq("id", siteId).eq("company_id", profile.company_id).maybeSingle();
    if (!site) return json({
      error: "Site not found."
    }, 404);
    const regq = await registry();
    const live = body?.live !== false;
    const imported = site.settings?.imported === true;
    const def = regq.get(imported ? "site_set_live" : "publish_sales_page");
    if (!def) return json({
      error: "Publishing is not available right now."
    }, 503);
    const q = await queueWrite(supabase, def, imported ? {
      site_id: siteId,
      live
    } : {
      site_id: siteId,
      unpublish: !live
    }, qctx);
    return json(q.card ? {
      card: q.card
    } : {
      error: q.result?.error || "Could not prepare it."
    });
  }
  if (body?.action === "confirm_tool" || body?.action === "cancel_tool") {
    if (![
      "owner",
      "admin",
      "buyer"
    ].includes(profile.role)) return json({
      error: "Only owners, admins and buyers can do this."
    }, 403);
    const cctx = {
      token,
      userId: user.id,
      email: user.email ?? null,
      companyId: profile.company_id,
      role: profile.role,
      mediaBuyerId: profile.media_buyer_id ?? null,
      displayName: profile.display_name || ""
    };
    const pid = String(body?.pending_id ?? "");
    if (body.action === "cancel_tool") return json(await cancelPending(supabase, pid, cctx));
    try {
      const regc = await registry();
      const rr = await runPending(supabase, pid, cctx, regc);
      if (rr.ok) {
        if (rr.args?.site_id && /^site_|publish_sales_page|edit_sales_page|build_sales_page|import_html_page/.test(rr.tool)) await purgeSiteCache(supabase, String(rr.args.site_id)).catch(()=>{});
        const bc = cardFor(regc.get(rr.tool), rr.args ?? {}, rr.out);
        let card = bc;
        if (bc?.type === "plan_ref") card = await planCardById(bc.plan_id, {
          companyId: profile.company_id,
          role: profile.role,
          userId: user.id,
          authHeader
        }).catch(()=>null);
        return json({
          ok: true,
          title: rr.title,
          tool: rr.tool,
          text: forModel(rr.out, 3500),
          card
        });
      }
      return json(rr);
    } catch (e) {
      return json({
        ok: false,
        error: e.message
      });
    }
  }
  const question = (body?.question || "").toString().trim();
  if (!question) return json({
    error: "A question is required"
  }, 400);
  const history = Array.isArray(body?.history) ? body.history.filter((m)=>(m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string").slice(-12) : [];
  if (!OPENAI_API_KEY) {
    return json({
      answer: "AI chat isn't switched on yet for this workspace — an admin needs to add an OPENAI_API_KEY in Supabase (Project Settings → Edge Functions → Secrets) before I can answer questions."
    });
  }
  const ctx = {
    companyId: profile.company_id,
    role: profile.role,
    mediaBuyerId: profile.media_buyer_id,
    deliveryAgentId: profile.delivery_agent_id,
    userId: user.id,
    displayName: profile.display_name || "",
    authHeader,
    account: null,
    proposals: [],
    cards: []
  };
  const activeId = typeof body?.active_ad_account_id === "string" ? body.active_ad_account_id : "";
  if (/^[0-9a-f-]{36}$/i.test(activeId)) {
    let aq = supabase.from("ad_accounts").select("id, name, nickname, balance_naira, low_balance_threshold_naira, media_buyer_id").eq("id", activeId).eq("company_id", ctx.companyId);
    if (ctx.role === "buyer") aq = aq.eq("media_buyer_id", ctx.mediaBuyerId);
    const { data: a } = await aq.maybeSingle();
    if (a) ctx.account = {
      id: a.id,
      name: a.nickname || a.name || a.id,
      balance: a.balance_naira ?? null,
      lowThreshold: a.low_balance_threshold_naira ?? null
    };
  }
  // Everything the prompt needs is loaded at the same time, and the slow parts are remembered for a short while
  // (the data snapshot for a minute, the business brief for five), so a follow-up question does not pay for them again.
  const sinceIso = new Date(Date.now() - 7 * 24 * 3600 * 1e3).toISOString();
  const canBridge = [
    "owner",
    "admin",
    "buyer"
  ].includes(ctx.role);
  const dataKey = `${ctx.role}:${ctx.companyId}:${ctx.mediaBuyerId ?? ctx.deliveryAgentId ?? ""}`;
  const loadData = async ()=>{
    const hit = DATA_CACHE.get(dataKey);
    if (hit && Date.now() - hit.at < 60_000 && body?.fresh !== true) return hit.v;
    let v;
    if (ctx.role === "owner" || ctx.role === "admin") v = await buildAdminContext(ctx.companyId, sinceIso);
    else if (ctx.role === "buyer") v = await buildBuyerContext(ctx.companyId, ctx.mediaBuyerId, sinceIso);
    else if (ctx.role === "customer_care") v = await buildCareContext(ctx.companyId, sinceIso);
    else if (ctx.role === "delivery_agent") v = await buildDeliveryContext(ctx.companyId, ctx.deliveryAgentId, sinceIso);
    else v = {
      note: "No specific data view defined for this role yet."
    };
    DATA_CACHE.set(dataKey, {
      at: Date.now(),
      v
    });
    return v;
  };
  const companyP = supabase.from("companies").select("name").eq("id", ctx.companyId).maybeSingle();
  const briefP = companyP.then(async ({ data: cr })=>{
    const nm = cr?.name || "the company";
    const hit = BRIEF_CACHE.get(ctx.companyId);
    if (hit && Date.now() - hit.at < 300_000) return hit.v;
    const v = await buildBusinessBrief(ctx.companyId, nm).catch(()=>({
        text: `BUSINESS: ${nm}.`,
        language: "pidgin_mix"
      }));
    BRIEF_CACHE.set(ctx.companyId, {
      at: Date.now(),
      v
    });
    return v;
  });
  const keywordAreas = canBridge ? routeAreas(question, history) : [];
  const [krRes, { data: companyRow }, dataRes, brief, regLoaded, llmAreas] = await Promise.all([
    canBridge ? supabase.from("kill_rules").select("kind, enabled, auto_kill, max_cost_per_result, min_spend, min_hours").eq("profile_id", ctx.userId) : Promise.resolve({
      data: []
    }),
    companyP,
    loadData().then((v)=>({
        v
      }), (e)=>({
        err: e
      })),
    briefP,
    canBridge ? registry().catch(()=>new Map()) : Promise.resolve(new Map()),
    // a cheap, fast model works out which tool groups an unclear message needs while the data loads
    canBridge && !keywordAreas.length && question.length >= 20 ? llmRoute(question, history) : Promise.resolve([])
  ]);
  if (dataRes.err) return json({
    error: "Couldn't pull your data: " + dataRes.err.message
  }, 500);
  const data = dataRes.v;
  const killRules = krRes.data || [];
  const companyName = companyRow?.name || "the company";
  const businessBrief = brief.text;
  const roleLabel = {
    owner: "the company owner",
    admin: "an admin",
    buyer: "a media buyer",
    customer_care: "a customer care agent",
    delivery_agent: "a delivery agent"
  };
  const systemPrompt = `You are the AI assistant built into ${companyName}'s operations dashboard (a media-buying + order/delivery CRM for Nigerian e-commerce).
You are talking to ${ctx.displayName || "a team member"}, who is ${roleLabel[ctx.role] || ctx.role} at this company.

You have two sources of truth:
1. A DATA snapshot below (last 7 days unless noted) for common questions.
2. Tools you can call for anything not already in that snapshot, or to take a real action (request funds, approve a fund request). Prefer calling a tool over saying you don't have data — you very likely can look it up. Only say you can't help if a tool call genuinely comes back empty or errors.

Rules:
- Never invent numbers, names, balances or outcomes. Only state what the DATA or a tool result actually returned.
- Money is in Naira — use ₦.
- Be concise and direct: short paragraphs or bullet points, not a wall of text. This person is busy.
- For an action tool (request_funds, approve_fund_request): if the user already gave you what's needed (e.g. "request 50000 for TikTok ads"), just call it — don't ask for confirmation first, the same way clicking the button on the dashboard doesn't ask twice. Only ask a clarifying question if something required is actually missing (e.g. no amount given).
- request_funds only works for a buyer and needs the Meta account number and bank Meta shows (ask for them if missing); list_pending_fund_requests only works for an owner/admin; approve_fund_request cannot send money (it needs the admin's transfer PIN on the Wallet tab), so tell the admin to approve there. If the signed-in person's role doesn't allow it, say so plainly instead of calling the tool.
- Revora-provided ad accounts are paid from the wallet of the media buyer they are shared with (an owner/admin's own are paid from the company wallet). Nobody requests funds for them: the buyer tops up their wallet on the Wallet tab (Top up). request_funds is only for the person's OWN (personal) ad accounts.
- If you call list_ad_accounts and there's more than one account, list them clearly (name + balance) in your answer so the person can see all of them at once.
- For performance/KPI questions about a specific ad account (spend, CTR, orders, CPA, impressions, clicks) use get_ad_account_performance, not list_ad_accounts (that one only has balance). If the name is ambiguous it'll tell you the matches it found.
- query_data is your general-purpose lookup for anything else across the site: orders (search by customer name/phone, filter by status), ad sets, daily performance metrics, creatives, products, the leaderboard (media_buyers), pending approvals, AI call logs (voice_calls), and website leads. Use it instead of saying you don't have something.
- Sending real money (e.g. "send 5k to 238193057227 Paga") is DIFFERENT from request_funds/approve_fund_request: it is owner/admin only, and you can NEVER send it yourself. Call resolve_bank_account with the account number, bank name, and amount they stated. That ONLY verifies whose account it is -- it never moves money. Once it comes back verified, tell them the account name it resolved to and that you've put up a confirm card for them -- the actual send happens only when they click Confirm and re-enter their password on the dashboard, which you cannot do for them. Never say the money has been sent or is on its way -- you don't know that; only the confirm step knows.
- Buyers never send money themselves (an admin approves with a transfer PIN and Revora sends it), so do not use resolve_meta_transfer_account.

- ACTIVE AD ACCOUNT: ${ctx.account ? `the person is currently working in the ad account "${ctx.account.name}" (id ${ctx.account.id})${ctx.account.balance != null ? `, prepaid balance about ${fmtNaira(ctx.account.balance)}` : ""}. When they say "my ad account", "this account", "my ads", "how are my ads doing" etc., they mean THIS one — NEVER ask which ad account. Only talk about a different account if they name one.` : "none is selected right now (the person is on the all-accounts view). If they ask about ads, call list_ad_accounts and ask which one only if there is more than one."}
- For ad set / ad level questions call get_live_ads (live from Meta, per campaign, ad set and ad: spend, purchases, cost per purchase, messages, cost per message, landing page views, cost per landing page view, link clicks, cost per link click, link CTR, impressions, CPM, reach, frequency). Always include landing page views and their cost when judging website ads. List the ads under each ad set when asked, and comment on what is working or not. Judge against THIS PERSON'S kill thresholds (below), not made-up benchmarks; the tool also marks ads that break them.
- KILL THRESHOLDS for this person (their own settings): ${killRules.length ? JSON.stringify(killRules.map((r)=>({
      type: r.kind === "messaging" ? "WhatsApp message ads" : "website purchase ads",
      rule_on: r.enabled,
      auto_pause: r.auto_kill,
      kill_if_cost_per_result_above_naira: Number(r.max_cost_per_result),
      only_judge_after_spend_naira: Number(r.min_spend),
      only_judge_after_hours: Number(r.min_hours)
    }))) : "none set yet — tell them they can set them in Settings → Ad kill rules."}
- Taking action on ads: use propose_status_change (pause/kill/resume an ad, ad set or campaign) and propose_budget_change (scale a daily budget). These NEVER execute directly — they put a confirm card in the chat and the person taps Confirm. So after calling one, say what you propose and why, and that it is waiting for their tap. Never say it is done. Get the ids from get_live_ads. You may propose several at once. Do not propose pausing something just because it is new — respect the min spend/hours in their thresholds.
- Creating a whole new campaign from chat is coming soon; for now point them to the Create/Launch button.

MORE TOOLS: besides the tools listed with this chat you can be given more tools for Autopilot (the AI team that researches a product, builds the page and pictures, plans and watches a campaign like a media buyer: start_autopilot, autopilot_status, approve_autopilot_launch, cancel_autopilot, retry_autopilot; owners and admins only), plans (list_plans, get_plan, update_plan, add_ad_set, get_ads, edit_ad), creatives and images, products, sales pages and file websites (site_*), money, orders, social posts and housing. They appear in your tool list when the message is about them. If you need a kind of tool you do not see, call more_tools with the area names. Tools that only read run straight away. Tools that change, spend, publish or move money are never run by you: a confirm card goes to the person and nothing happens until they tap it, so say what you asked them to confirm and never say it is done. Never set confirmed, person_confirmed or person_approved yourself. Money is shown in the ad account's own currency, not always naira.

${businessBrief}

${PLAYBOOK}

DATA (JSON):
${JSON.stringify(data)}`;
  const TOOLS = [
    {
      type: "function",
      function: {
        name: "write_ad_copy",
        description: "Write finished ad copy (long-form primary text, headlines, description, hooks, CTA) for a product. It reads the seller's past ads, product record and niche, writes in two passes and returns polished markdown. ALWAYS use this for any request to write ad copy, hooks, headlines or descriptions. Show its copy_markdown exactly as returned. If it returns needs_info, ask the person that question instead.",
        parameters: {
          type: "object",
          properties: {
            product_name: {
              type: "string",
              description: "Which product (name or part of it). Omit only if the person gave the facts themselves."
            },
            facts: {
              type: "string",
              description: "Product or offer facts supplied by the person in chat, when there is no product record."
            },
            goal: {
              type: "string",
              enum: [
                "whatsapp",
                "website",
                "messenger",
                "instagram"
              ],
              description: "Where the ad sends people. Default whatsapp."
            },
            count: {
              type: "number",
              description: "How many ads (1-5). Default 3."
            },
            angle: {
              type: "string",
              description: "A specific angle the person asked for, if any."
            },
            language: {
              type: "string",
              enum: [
                "pidgin_mix",
                "english",
                "pidgin",
                "yoruba_mix",
                "igbo_mix",
                "hausa_mix"
              ],
              description: "Only if the person asked for a language different from their default."
            },
            language_note: {
              type: "string",
              description: "Free-text language request, e.g. 'full Pidgin' or 'Yoruba and English'."
            },
            notes: {
              type: "string",
              description: "Anything else the person asked for (offer, audience, tone)."
            }
          },
          required: []
        }
      }
    },
    {
      type: "function",
      function: {
        name: "ask_for_image",
        description: "Show the person an upload card right in the chat so they can drop or pick pictures or videos from their phone or computer. They go straight into their creative vault. Use it whenever you need an image from them (a product photo, a creative, a logo) instead of asking for a link. Write ONE short line, then stop and wait: when they upload, you get a message with the new creative ids.",
        parameters: {
          type: "object",
          properties: {
            purpose: {
              type: "string",
              description: "What it is for, in a few plain words (shown on the card)."
            },
            product_name: {
              type: "string",
              description: "The product the pictures belong to, if known."
            },
            allow_video: {
              type: "boolean"
            }
          },
          required: [
            "purpose"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "ask_questions",
        description: "Show the person a card of 1-4 quick tap-to-answer questions (each with 2-8 short options) instead of asking in text. Use whenever you need choices from them, such as where ads should send people, how many ad sets, who should see the ads. Pre-mark your recommendation. Never ask what you can decide yourself.",
        parameters: {
          type: "object",
          properties: {
            title: {
              type: "string"
            },
            subtitle: {
              type: "string"
            },
            questions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: {
                    type: "string"
                  },
                  label: {
                    type: "string"
                  },
                  options: {
                    type: "array",
                    items: {
                      type: "string"
                    }
                  },
                  multi: {
                    type: "boolean"
                  },
                  recommended: {
                    type: "string"
                  }
                },
                required: [
                  "label",
                  "options"
                ]
              }
            }
          },
          required: [
            "questions"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "show_creatives",
        description: "Show a card with the person's existing creatives for a product (tick to use), an upload button and a generate button, plus the ad copy to review. Call it after the copy is written. Pass the first ad's primary text, headline and description so they appear editable on the card.",
        parameters: {
          type: "object",
          properties: {
            product_name: {
              type: "string"
            },
            primary_text: {
              type: "string"
            },
            headline: {
              type: "string"
            },
            description: {
              type: "string"
            }
          },
          required: []
        }
      }
    },
    {
      type: "function",
      function: {
        name: "search_audiences",
        description: "Find real Meta targeting options. kind 'interest' returns interests and job-type audiences (id + name + size) for plain descriptions like business owners, students, new mums, gut health. kind 'city' returns Nigerian cities (key, name, region). Use the exact id and name when planning.",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string"
            },
            kind: {
              type: "string",
              enum: [
                "interest",
                "city"
              ]
            }
          },
          required: [
            "query"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "estimate_reach",
        description: "Ask Meta how many people an audience reaches (states, cities, interests, ages, gender).",
        parameters: {
          type: "object",
          properties: {
            states: {
              type: "array",
              items: {
                type: "string"
              }
            },
            cities: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  key: {
                    type: "string"
                  },
                  radius: {
                    type: "number"
                  }
                }
              }
            },
            interests: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: {
                    type: "string"
                  },
                  name: {
                    type: "string"
                  }
                }
              }
            },
            age_min: {
              type: "number"
            },
            age_max: {
              type: "number"
            },
            gender: {
              type: "string",
              enum: [
                "all",
                "male",
                "female"
              ]
            }
          },
          required: []
        }
      }
    },
    {
      type: "function",
      function: {
        name: "check_pixel",
        description: "Check whether the selected ad account's Meta pixel is connected and firing, with event counts for the last 7 days (PageView, Purchase and so on) and a plain verdict.",
        parameters: {
          type: "object",
          properties: {},
          required: []
        }
      }
    },
    {
      type: "function",
      function: {
        name: "plan_campaign",
        description: "Build the campaign plan and show it as a card with Approve, Edit and Cancel buttons. It does NOT launch anything: only the person's tap on Approve launches. Needs, all stated by the person: product, destination (website, WhatsApp, Messenger, Instagram or Instant form), 1-6 ad sets (who, where, daily budget), the chosen creative ids, how many ads per ad set (use ads[] to reuse creatives), and the ad copy versions. Never call it before copy and creatives exist.",
        parameters: {
          type: "object",
          properties: {
            product_name: {
              type: "string"
            },
            destination: {
              type: "string",
              enum: [
                "website",
                "whatsapp",
                "messenger",
                "instagram",
                "form"
              ],
              description: "Where people go: website (landing page), a chat on whatsapp, messenger or instagram, or form (an Instant lead form inside Facebook/Instagram; always the Leads objective)."
            },
            lead_form_id: {
              type: "string",
              description: "For destination form: an existing Instant form id on the Page. Omit to create a default form (name, phone, city) when the plan is approved."
            },
            lead_form_name: {
              type: "string",
              description: "For destination form: name for the new form."
            },
            objective: {
              type: "string",
              enum: [
                "sales",
                "leads",
                "traffic",
                "engagement",
                "awareness"
              ],
              description: "What the campaign is for. Default sales. WhatsApp is always sales. Messenger/Instagram: sales, leads or engagement. Website: any."
            },
            budget_type: {
              type: "string",
              enum: [
                "abo",
                "cbo"
              ],
              description: "abo = each ad set has its own daily budget (default). cbo = one campaign budget (the sum of the ad set budgets) that Meta shares across ad sets."
            },
            launch_paused: {
              type: "boolean",
              description: "true = create everything on Meta but leave it PAUSED, so it shows in Ads Manager and nothing spends (a draft/test). Only when the person asks."
            },
            landing_url: {
              type: "string"
            },
            campaign_name: {
              type: "string"
            },
            asset_ids: {
              type: "array",
              items: {
                type: "string"
              },
              description: "Creative ids the person chose on the creative card (ids as shown on the card, including product:<uuid>:photo)."
            },
            ads: {
              type: "array",
              description: "The exact ads per ad set when the person wants more ads than creatives: one entry per ad. A creative can appear in several ads (reuse). Example for 3 creatives and 5 copies: [{asset_id:A,copy_index:0},{asset_id:B,copy_index:1},{asset_id:C,copy_index:2},{asset_id:A,copy_index:3},{asset_id:B,copy_index:4}]. Count the entries: that is the number of ads per ad set.",
              items: {
                type: "object",
                properties: {
                  asset_id: {
                    type: "string"
                  },
                  copy_index: {
                    type: "number"
                  }
                },
                required: [
                  "asset_id",
                  "copy_index"
                ]
              }
            },
            person_confirmed: {
              type: "boolean",
              description: "true ONLY when the person themselves stated destination (website or WhatsApp), the daily budget per ad set, who/where, and the creatives. Never guess; ask first."
            },
            copies: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  primary_text: {
                    type: "string"
                  },
                  headline: {
                    type: "string"
                  },
                  description: {
                    type: "string"
                  }
                },
                required: [
                  "primary_text"
                ]
              }
            },
            adsets: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: {
                    type: "string"
                  },
                  budget_naira: {
                    type: "number"
                  },
                  age_min: {
                    type: "number"
                  },
                  age_max: {
                    type: "number"
                  },
                  gender: {
                    type: "string",
                    enum: [
                      "all",
                      "male",
                      "female"
                    ]
                  },
                  states: {
                    type: "array",
                    items: {
                      type: "string"
                    }
                  },
                  cities: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        key: {
                          type: "string"
                        },
                        name: {
                          type: "string"
                        },
                        region: {
                          type: "string"
                        }
                      }
                    }
                  },
                  interests: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: {
                          type: "string"
                        },
                        name: {
                          type: "string"
                        }
                      }
                    }
                  }
                },
                required: [
                  "label",
                  "budget_naira"
                ]
              }
            }
          },
          required: [
            "product_name",
            "destination",
            "adsets",
            "asset_ids",
            "copies",
            "person_confirmed"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "review_ads_card",
        description: "After get_live_ads, show the review card: ads to KEEP (and scale or duplicate), how many to WATCH, and ads to STOP, each with a plain reason and tap buttons. Action kinds: pause, resume, budget (give new_daily_budget and current_daily_budget in Naira), duplicate. Use real ids from get_live_ads.",
        parameters: {
          type: "object",
          properties: {
            headline: {
              type: "string",
              description: "One sentence answer, e.g. One ad is carrying the campaign and one is wasting money."
            },
            keep: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: {
                    type: "string"
                  },
                  level: {
                    type: "string",
                    enum: [
                      "ad",
                      "adset"
                    ]
                  },
                  name: {
                    type: "string"
                  },
                  why: {
                    type: "string"
                  },
                  actions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        kind: {
                          type: "string",
                          enum: [
                            "pause",
                            "resume",
                            "budget",
                            "duplicate"
                          ]
                        },
                        label: {
                          type: "string"
                        },
                        new_daily_budget: {
                          type: "number"
                        },
                        current_daily_budget: {
                          type: "number"
                        }
                      }
                    }
                  }
                },
                required: [
                  "id",
                  "name",
                  "why"
                ]
              }
            },
            watch_count: {
              type: "number"
            },
            watch_note: {
              type: "string"
            },
            stop: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: {
                    type: "string"
                  },
                  level: {
                    type: "string",
                    enum: [
                      "ad",
                      "adset"
                    ]
                  },
                  name: {
                    type: "string"
                  },
                  why: {
                    type: "string"
                  },
                  actions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        kind: {
                          type: "string"
                        },
                        label: {
                          type: "string"
                        }
                      }
                    }
                  }
                },
                required: [
                  "id",
                  "name",
                  "why"
                ]
              }
            }
          },
          required: [
            "headline"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "save_product_facts",
        description: "Save what the person told you about a product (what it is, benefits, safety notes) onto its product record so ad copy is always about the right product. Use it right after they answer your question about an unfamiliar or empty product. Use only their words, no embellishment.",
        parameters: {
          type: "object",
          properties: {
            product_name: {
              type: "string"
            },
            description: {
              type: "string",
              description: "What the product is and what it is for, in plain words, as the person said it."
            },
            benefits: {
              type: "string",
              description: "Its main benefits, short lines."
            },
            safety_notes: {
              type: "string"
            }
          },
          required: [
            "product_name",
            "description"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "get_product",
        description: "Full details of one of the company's products (description, benefits, safety notes, price, landing page) by name. Use before writing ad copy, descriptions or answering detailed product questions when the short summary in the prompt is not enough.",
        parameters: {
          type: "object",
          properties: {
            product_name: {
              type: "string",
              description: "Product name or part of it"
            }
          },
          required: [
            "product_name"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "list_ad_accounts",
        description: "List Meta ad accounts (with their cached balance) visible to this user. Use for balance/status questions. For spend/CTR/orders/CPA use get_ad_account_performance instead.",
        parameters: {
          type: "object",
          properties: {},
          required: []
        }
      }
    },
    {
      type: "function",
      function: {
        name: "get_ad_account_performance",
        description: "Get real KPIs for one ad account by name: total spend, orders, CTR, clicks, impressions, cost per order, plus a per-ad-set breakdown. Use this for any 'how is X account performing' / 'KPI' / 'metrics' question.",
        parameters: {
          type: "object",
          properties: {
            ad_account_name: {
              type: "string",
              description: "The ad account's name or nickname (partial match is fine, e.g. 'Femi tec' or 'BEYCEE')"
            },
            days: {
              type: "number",
              description: "How many days back to look. Defaults to 7."
            }
          },
          required: [
            "ad_account_name"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "get_live_ads",
        description: "LIVE from Meta: every campaign > ad set > ad in the person's currently selected ad account (or another account by id) with status, daily budget, spend, purchases and cost per purchase, conversations (messages) and cost per message, landing page views and cost per landing page view, link clicks and cost per link click, link CTR, impressions, CPM, reach, frequency, plus (when Meta reported them) purchase value, ROAS, add to cart, checkouts, video hook/hold rate and ThruPlays, engagement, and whether each ad breaks the person's kill thresholds. Use for any question about ad sets, ads, what is working, what to kill or scale.",
        parameters: {
          type: "object",
          properties: {
            range: {
              type: "string",
              enum: [
                "today",
                "yesterday",
                "last3",
                "last7",
                "last30",
                "lifetime"
              ],
              description: "Date range, default last7."
            },
            ad_account_id: {
              type: "string",
              description: "Only pass to look at a different ad account than the selected one."
            },
            only_active: {
              type: "boolean",
              description: "Only show running items (default true). Pass false to include paused ones."
            }
          },
          required: []
        }
      }
    },
    {
      type: "function",
      function: {
        name: "propose_status_change",
        description: "PROPOSE pausing (kill) or resuming a campaign, ad set or ad. Does not execute -- shows a confirm card the person taps. Owner/admin/buyer only.",
        parameters: {
          type: "object",
          properties: {
            level: {
              type: "string",
              enum: [
                "campaign",
                "adset",
                "ad"
              ]
            },
            object_id: {
              type: "string",
              description: "Meta id from get_live_ads"
            },
            object_name: {
              type: "string"
            },
            status: {
              type: "string",
              enum: [
                "PAUSED",
                "ACTIVE"
              ]
            },
            reason: {
              type: "string",
              description: "One short sentence with the numbers behind it."
            },
            ad_account_id: {
              type: "string",
              description: "Only if not the selected account."
            }
          },
          required: [
            "level",
            "object_id",
            "status",
            "reason"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "propose_budget_change",
        description: "PROPOSE changing the daily budget of an ad set or campaign (scale up or down), in Naira. Does not execute -- shows a confirm card. Owner/admin/buyer only.",
        parameters: {
          type: "object",
          properties: {
            level: {
              type: "string",
              enum: [
                "campaign",
                "adset"
              ]
            },
            object_id: {
              type: "string"
            },
            object_name: {
              type: "string"
            },
            current_daily_budget: {
              type: "number",
              description: "Naira, from get_live_ads"
            },
            new_daily_budget: {
              type: "number",
              description: "Naira"
            },
            reason: {
              type: "string"
            },
            ad_account_id: {
              type: "string",
              description: "Only if not the selected account."
            }
          },
          required: [
            "level",
            "object_id",
            "new_daily_budget",
            "reason"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "query_data",
        description: "General-purpose lookup across the company's live data. Use for anything not covered by a more specific tool: find an order by customer name/phone, list orders by status, look up ad sets, creatives, products, pending approvals, AI call logs, website leads, or the buyer leaderboard.",
        parameters: {
          type: "object",
          properties: {
            table: {
              type: "string",
              enum: [
                "orders",
                "ad_sets",
                "daily_metrics",
                "creative_assets",
                "products",
                "media_buyers",
                "pending_approvals",
                "voice_calls",
                "website_leads"
              ],
              description: "Which table to query."
            },
            search: {
              type: "string",
              description: "Free-text search (e.g. a customer name, phone number, or ad set name) -- matched against that table's main name/identifier field."
            },
            filters: {
              type: "object",
              description: "Exact-match filters as {column: value} or {column: [value1,value2]} for 'one of these'. Only columns relevant to the chosen table are honored.",
              additionalProperties: true
            },
            days: {
              type: "number",
              description: "Only return rows from the last N days (uses each table's own date column). Omit for no date filter."
            },
            limit: {
              type: "number",
              description: "Max rows to return, default 20, max 50."
            }
          },
          required: [
            "table"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "get_wallet_balance",
        description: "Get the funding wallet balance: company-wide breakdown for an owner/admin, or just the signed-in buyer's own balance for a buyer.",
        parameters: {
          type: "object",
          properties: {},
          required: []
        }
      }
    },
    {
      type: "function",
      function: {
        name: "request_funds",
        description: "Submit a fund request for the signed-in buyer, exactly like clicking 'Request funds' on the Wallet tab. The money goes to the person's Meta ad account billing account, so the Meta account number and bank (shown by Meta as Meta/Facebook) are required; Revora checks the account really belongs to Meta/Facebook. Buyer role only. Nothing is sent until an admin approves with their transfer PIN.",
        parameters: {
          type: "object",
          properties: {
            amount_naira: {
              type: "number",
              description: "Amount in Naira to request"
            },
            account_number: {
              type: "string",
              description: "The 10-digit account number Meta shows for paying into the ad account"
            },
            bank_name: {
              type: "string",
              description: "The bank Meta shows with that account number"
            },
            note: {
              type: "string",
              description: "Optional note on what it's for"
            }
          },
          required: [
            "amount_naira",
            "account_number",
            "bank_name"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "list_pending_fund_requests",
        description: "List fund requests awaiting approval, with buyer name and amount. Owner/admin only.",
        parameters: {
          type: "object",
          properties: {},
          required: []
        }
      }
    },
    {
      type: "function",
      function: {
        name: "approve_fund_request",
        description: "Approve a pending fund request by id, exactly like clicking 'Approve' on the Wallet tab. Owner/admin only.",
        parameters: {
          type: "object",
          properties: {
            fund_request_id: {
              type: "string",
              description: "The fund request's id, from list_pending_fund_requests"
            }
          },
          required: [
            "fund_request_id"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "resolve_bank_account",
        description: "Verify who a bank account belongs to before sending money, exactly like Paystack's own account lookup. This ONLY verifies -- it never moves money. Owner/admin only. After this returns, a confirm-and-send card appears on the dashboard; the person must click it and enter their password for anything to actually be sent.",
        parameters: {
          type: "object",
          properties: {
            account_number: {
              type: "string",
              description: "The destination account number"
            },
            bank_name: {
              type: "string",
              description: "The bank name, e.g. 'Opay', 'Paga', 'GTBank', 'Access Bank'"
            },
            amount_naira: {
              type: "number",
              description: "Amount in Naira the person wants to send"
            },
            note: {
              type: "string",
              description: "Optional note on what this payment is for, e.g. 'Facebook Ads'"
            }
          },
          required: [
            "account_number",
            "bank_name",
            "amount_naira"
          ]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "resolve_meta_transfer_account",
        description: "No longer used: media buyers do not send money themselves any more (an admin approves with a transfer PIN and Revora sends it).",
        parameters: {
          type: "object",
          properties: {
            account_number: {
              type: "string",
              description: "The destination account number"
            },
            bank_name: {
              type: "string",
              description: "The bank name"
            },
            amount_naira: {
              type: "number",
              description: "Unused"
            }
          },
          required: [
            "account_number",
            "bank_name"
          ]
        }
      }
    }
  ];
  const messages = [
    {
      role: "system",
      content: systemPrompt
    },
    ...history,
    {
      role: "user",
      content: question
    }
  ];
  let quickReplies = [];
  let pendingPayment = null;
  // Tools from the connected-assistant functions (see bridge.ts): only the groups this message needs, more on request.
  let bridgeOn = ["owner", "admin", "buyer"].includes(ctx.role);
  // Autopilot is for owners and admins only (ai-team enforces it too); buyers never see those tools.
  const reg = bridgeOn ? new Map([
    ...regLoaded
  ].filter(([, d])=>d.group !== "ai-team" || ctx.role === "owner" || ctx.role === "admin")) : new Map();
  const activeAreas = new Set(bridgeOn ? [
    ...keywordAreas,
    ...llmAreas
  ] : []);
  const bctx = {
    token: authHeader.replace(/^Bearer\s+/i, ""),
    userId: ctx.userId,
    email: user.email ?? null,
    companyId: ctx.companyId,
    role: ctx.role,
    mediaBuyerId: ctx.mediaBuyerId ?? null,
    displayName: ctx.displayName || ""
  };
  const MORE_TOOLS = {
    type: "function",
    function: {
      name: "more_tools",
      description: "Get more tools when the ones you have do not cover the request. Pass the areas you need.",
      parameters: {
        type: "object",
        properties: {
          areas: {
            type: "array",
            items: {
              type: "string",
              enum: AREAS
            }
          }
        },
        required: [
          "areas"
        ]
      }
    }
  };
  const bridgeTools = ()=>bridgeOn ? [
      ...toolsForAreas(reg, [
        ...activeAreas
      ]).map(toOpenAI),
      ...extraTools(),
      MORE_TOOLS
    ] : [];
  const fail = (status, error)=>({
      status,
      body: {
        error
      }
    });
  // One model call. When streaming, the answer's words are sent to the person as they are written.
  const callModel = async (withBridge, emit)=>{
    const stream = typeof emit === "function";
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages,
        tools: [
          ...TOOLS,
          ...withBridge ? bridgeTools() : []
        ],
        tool_choice: "auto",
        temperature: 0.4,
        max_tokens: 2200,
        ...stream ? {
          stream: true
        } : {}
      })
    });
    if (!r.ok) {
      const out = await r.json().catch(()=>({}));
      return {
        ok: false,
        status: r.status,
        error: out?.error?.message || "AI request failed"
      };
    }
    if (!stream) {
      const out = await r.json();
      const msg = out?.choices?.[0]?.message;
      return msg ? {
        ok: true,
        msg
      } : {
        ok: false,
        status: 502,
        error: "AI returned no response"
      };
    }
    const msg = {
      role: "assistant",
      content: "",
      tool_calls: []
    };
    const dec = new TextDecoder();
    const reader = r.body.getReader();
    let buf = "", sentText = false;
    for(;;){
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, {
        stream: true
      });
      let i;
      while((i = buf.indexOf("\n")) >= 0){
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") continue;
        let j;
        try {
          j = JSON.parse(payload);
        } catch  {
          continue;
        }
        const d = j?.choices?.[0]?.delta;
        if (!d) continue;
        if (d.content) {
          msg.content += d.content;
          if (!msg.tool_calls.length) {
            sentText = true;
            emit({
              type: "delta",
              text: d.content
            });
          }
        }
        for (const t of d.tool_calls || []){
          if (!msg.tool_calls.length && sentText) {
            emit({
              type: "reset"
            });
            sentText = false;
          }
          const c = msg.tool_calls[t.index] ??= {
            id: "",
            type: "function",
            function: {
              name: "",
              arguments: ""
            }
          };
          if (t.id) c.id = t.id;
          if (t.function?.name) c.function.name += t.function.name;
          if (t.function?.arguments) c.function.arguments += t.function.arguments;
        }
      }
    }
    msg.tool_calls = msg.tool_calls.filter(Boolean);
    if (!msg.tool_calls.length) delete msg.tool_calls;
    return {
      ok: true,
      msg
    };
  };
  // Runs one tool call the model asked for and returns the message that goes back to the model.
  const execTool = async (tc)=>{
    let args = {};
    try {
      args = JSON.parse(tc.function.arguments || "{}");
    } catch  {}
    const tname = tc.function.name;
    const bdef = bridgeOn && toolsForAreas(reg, [
      ...activeAreas
    ]).some((d)=>d.name === tname) ? reg.get(tname) : null;
    let result;
    if (tname === "more_tools") {
      const asked = (Array.isArray(args?.areas) ? args.areas : []).filter((a)=>AREAS.includes(a));
      asked.forEach((a)=>activeAreas.add(a));
      result = {
        ok: true,
        added: asked,
        note: "Those tools are available from your next step."
      };
    } else if (bdef) {
      if (!isReadOnly(bdef)) {
        const q = await queueWrite(supabase, bdef, args, bctx);
        if (q.card) ctx.cards.push(q.card);
        result = q.result;
      } else {
        result = await bridgeCall(bdef, args, bctx);
        const bc = cardFor(bdef, args, result);
        if (bc?.type === "plan_ref") {
          const pc = await planCardById(bc.plan_id, ctx).catch(()=>null);
          if (pc) ctx.cards.push(pc);
        } else if (bc) ctx.cards.push(bc);
      }
    } else if (tname === "write_ad_copy") result = await writeAdCopy(args, ctx, brief).catch((e)=>({
        error: "Could not write the copy: " + e.message
      }));
    else result = (await runExtra(tname, args, bctx)) ?? await runTool(tname, args, ctx);
    if (tname === "list_ad_accounts" && Array.isArray(result) && result.length > 1) {
      quickReplies = result.slice(0, 6).map((a)=>`What's the balance on ${a.name}?`);
    }
    if (tname === "get_ad_account_performance" && result?.ambiguous) {
      quickReplies = (result.matches || []).slice(0, 6).map((n)=>`KPI for ${n}`);
    }
    if (tname === "resolve_bank_account" && result?.verified) {
      pendingPayment = result;
    }
    if (tname === "request_funds" && result?.ambiguous) {
      quickReplies = (result.matches || []).slice(0, 6).map((m)=>`Use ${m}`);
    }
    return {
      role: "tool",
      tool_call_id: tc.id,
      content: bdef ? forModel(result) : JSON.stringify(result)
    };
  };
  const runLoop = async (emit)=>{
    try {
      for(let step = 0; step < 8; step++){
        let r = await callModel(true, emit);
        // If the model service refuses one of the connected tools' definitions, carry on with the built-in tools instead of failing the chat.
        if (!r.ok && r.status === 400 && bridgeOn) {
          console.error("bridge tools refused, retrying without them");
          bridgeOn = false;
          r = await callModel(false, emit);
        }
        if (!r.ok) return fail(502, r.error);
        const msg = r.msg;
        messages.push(msg);
        if (!msg.tool_calls || !msg.tool_calls.length) {
          return {
            status: 200,
            body: {
              answer: msg.content?.trim() || "I couldn't generate a response from your data just now — try again.",
              quick_replies: quickReplies,
              pending_payment: pendingPayment,
              proposals: ctx.proposals,
              cards: ctx.cards,
              active_account: ctx.account ? {
                id: ctx.account.id,
                name: ctx.account.name
              } : null
            }
          };
        }
        for (const tc of msg.tool_calls)emit?.({
          type: "status",
          text: STATUS_TEXT[tc.function.name] || (reg.get(tc.function.name)?.title ? `${reg.get(tc.function.name).title}…` : "Working on it…")
        });
        // Several reading tools in one step run side by side; anything that can change or show something runs in order.
        const calls = msg.tool_calls;
        const together = calls.length > 1 && calls.every((tc)=>PARALLEL_SAFE.has(tc.function.name) || (reg.get(tc.function.name) && isReadOnly(reg.get(tc.function.name)) && !TOOLS.some((t)=>t.function.name === tc.function.name)));
        if (together) messages.push(...await Promise.all(calls.map((tc)=>execTool(tc))));
        else for (const tc of calls)messages.push(await execTool(tc));
      }
      return fail(502, "That took too many steps to work out — try asking in a simpler way.");
    } catch (e) {
      return fail(502, "AI request failed: " + e.message);
    }
  };
  if (body?.stream === true) {
    const enc = new TextEncoder();
    const st = new ReadableStream({
      async start (c) {
        const send = (o)=>c.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
        send({
          type: "status",
          text: "Thinking…"
        });
        const res = await runLoop(send);
        send({
          type: "done",
          status: res.status,
          ...res.body
        });
        c.close();
      }
    });
    return new Response(st, {
      headers: {
        ...CORS,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no"
      }
    });
  }
  const res = await runLoop(undefined);
  return json(res.body, res.status);
});
const ADS_URL = `${SUPABASE_URL}/functions/v1/ads-manager`;
async function accountFor(ctx, requested) {
  if (!requested || requested === ctx.account?.id) {
    return ctx.account ?? {
      error: "No ad account is selected. Ask which one (use list_ad_accounts)."
    };
  }
  let q = supabase.from("ad_accounts").select("id, name, nickname, balance_naira, low_balance_threshold_naira, media_buyer_id").eq("id", requested).eq("company_id", ctx.companyId);
  if (ctx.role === "buyer") q = q.eq("media_buyer_id", ctx.mediaBuyerId);
  const { data: a } = await q.maybeSingle();
  if (!a) return {
    error: "That ad account was not found or is not yours."
  };
  return {
    id: a.id,
    name: a.nickname || a.name || a.id,
    balance: a.balance_naira ?? null,
    lowThreshold: a.low_balance_threshold_naira ?? null
  };
}
const r0 = (n, d = 0)=>n == null ? null : Number(Number(n).toFixed(d));
const pos = (k, v)=>v != null && Number(v) > 0 ? { [k]: v } : {};
const slimMetrics = (m)=>({
    spend: r0(m.spend),
    messages: m.kind === "messaging" || Number(m.conversations) > 0 ? m.conversations : void 0,
    cost_per_message: m.cost_per_conversation != null ? r0(m.cost_per_conversation) : void 0,
    purchases: m.kind === "purchase" || Number(m.purchases) > 0 ? m.purchases : void 0,
    cost_per_purchase: m.cost_per_purchase != null ? r0(m.cost_per_purchase) : void 0,
    ...(m.kind === "lead" || Number(m.leads) > 0 ? { leads: m.leads, cost_per_lead: m.cost_per_lead != null ? r0(m.cost_per_lead) : void 0 } : {}),
    ...(m.kind === "registration" || Number(m.registrations) > 0 ? { signups_completed: m.registrations, cost_per_signup: m.cost_per_registration != null ? r0(m.cost_per_registration) : void 0 } : {}),
    cost_per_result: r0(m.cost_per_result),
    landing_page_views: m.landing_page_views,
    cost_per_landing_page_view: m.cost_per_landing_page_view != null ? r0(m.cost_per_landing_page_view, 2) : void 0,
    link_clicks: m.clicks,
    cost_per_link_click: m.clicks > 0 ? r0(m.spend / m.clicks, 2) : void 0,
    link_ctr_percent: m.impressions > 0 ? r0(m.clicks / m.impressions * 100, 2) : void 0,
    ctr_percent_all_clicks: r0(m.ctr, 2),
    impressions: m.impressions,
    cpm: m.cpm != null ? r0(m.cpm, 2) : void 0,
    reach: m.reach,
    frequency: r0(m.frequency, 2),
    // buying steps, value, video and engagement: only included when Meta reported something
    ...pos("purchase_value", m.purchase_value ? r0(m.purchase_value) : null),
    ...pos("roas", m.purchase_value > 0 && m.spend > 0 ? r0(m.purchase_value / m.spend, 2) : null),
    ...pos("view_content", m.view_content), ...pos("add_to_cart", m.add_to_cart), ...pos("cost_per_add_to_cart", m.add_to_cart > 0 ? r0(m.spend / m.add_to_cart) : null),
    ...pos("checkouts_started", m.initiate_checkout), ...pos("cost_per_checkout", m.initiate_checkout > 0 ? r0(m.spend / m.initiate_checkout) : null),
    ...pos("purchase_rate_percent", m.landing_page_views > 0 && m.purchases > 0 ? r0(m.purchases / m.landing_page_views * 100, 2) : null),
    ...pos("outbound_clicks", m.outbound_clicks),
    ...pos("video_3s_plays", m.video_plays), ...pos("thruplays", m.video_thruplays),
    ...pos("cost_per_thruplay", m.video_thruplays > 0 ? r0(m.spend / m.video_thruplays, 2) : null),
    ...pos("hook_rate_percent", m.video_plays > 0 && m.impressions > 0 ? r0(m.video_plays / m.impressions * 100, 1) : null),
    ...pos("hold_rate_percent", m.video_plays > 0 ? r0(m.video_thruplays / m.video_plays * 100, 1) : null),
    ...pos("watched_25_percent", m.video_p25), ...pos("watched_50_percent", m.video_p50), ...pos("watched_75_percent", m.video_p75), ...pos("watched_100_percent", m.video_p100),
    ...pos("avg_watch_seconds", m.video_avg_seconds),
    ...pos("post_engagement", m.post_engagement), ...pos("reactions", m.reactions), ...pos("comments", m.comments), ...pos("shares", m.shares), ...pos("saves", m.saves)
  });
async function runTool(name, args, ctx) {
  switch(name){
    case "ask_questions":
      return askQuestionsTool(args, ctx);
    case "ask_for_image":
      ctx.cards.push({
        type: "upload",
        purpose: String(args?.purpose || "Add pictures").slice(0, 140),
        product: args?.product_name ? String(args.product_name).slice(0, 80) : null,
        video: args?.allow_video !== false
      });
      return {
        ok: true,
        note: "The upload card is on screen. Write one short line and stop. When the person uploads, a message with the creative ids arrives."
      };
    case "show_creatives":
      return await showCreativesTool(args, ctx);
    case "search_audiences":
      return await searchAudiencesTool(args, ctx);
    case "estimate_reach":
      return await estimateReachTool(args, ctx);
    case "check_pixel":
      return await checkPixelTool(ctx);
    case "plan_campaign":
      return await planCampaignTool(args, ctx);
    case "review_ads_card":
      return reviewCardTool(args, ctx);
    case "save_product_facts":
      {
        if (![
          "owner",
          "admin",
          "buyer"
        ].includes(ctx.role)) return {
          error: "Only owners, admins and media buyers can edit products."
        };
        const q = String(args?.product_name ?? "").trim();
        if (!q || !String(args?.description ?? "").trim()) return {
          error: "product_name and description are required."
        };
        const { data: rows } = await supabase.from("products").select("id, product_name").eq("company_id", ctx.companyId).ilike("product_name", `%${q.replace(/[%_]/g, "")}%`).limit(5);
        if (!rows?.length) return {
          error: `No product matching "${q}".`
        };
        const patch = {
          description: String(args.description).trim().slice(0, 2e3)
        };
        if (args.benefits) patch.benefits = String(args.benefits).trim().slice(0, 2e3);
        if (args.safety_notes) patch.safety_notes = String(args.safety_notes).trim().slice(0, 1e3);
        const { error } = await supabase.from("products").update(patch).in("id", rows.map((r)=>r.id));
        if (error) return {
          error: error.message
        };
        return {
          ok: true,
          updated: rows.length,
          note: "Saved. Now call write_ad_copy for this product."
        };
      }
    case "get_product":
      {
        const q = String(args?.product_name ?? "").trim();
        if (!q) return {
          error: "product_name is required"
        };
        const { data } = await supabase.from("products").select("product_name, default_order_value_naira, description, benefits, safety_notes, nafdac_reg_no, destination_type, landing_page_url, is_active, stock_on_hand").eq("company_id", ctx.companyId).ilike("product_name", `%${q.replace(/[%_]/g, "")}%`).limit(3);
        if (!data?.length) return {
          error: `No product matching "${q}". Ask which product they mean, or tell them to add it under Products.`
        };
        return {
          products: data
        };
      }
    case "get_live_ads":
      {
        if (![
          "owner",
          "admin",
          "buyer"
        ].includes(ctx.role)) return {
          error: "Only owners, admins and media buyers can see live ads."
        };
        const acct = await accountFor(ctx, args?.ad_account_id);
        if ("error" in acct) return acct;
        const range = [
          "today",
          "yesterday",
          "last3",
          "last7",
          "last30",
          "lifetime"
        ].includes(args?.range) ? args.range : "last7";
        const res = await fetch(ADS_URL, {
          method: "POST",
          headers: {
            Authorization: ctx.authHeader,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            action: "list",
            ad_account_id: acct.id,
            range
          })
        });
        const d = await res.json().catch(()=>null);
        if (!d?.ok) return {
          error: d?.error || "Could not load live ads from Meta."
        };
        const onlyActive = args?.only_active !== false;
        const live = (x)=>x.effective_status === "ACTIVE" || x.effective_status === "WITH_ISSUES";
        const adsByAdset = {};
        for (const a of d.ads){
          if (onlyActive && !live(a) && !(a.spend > 0)) continue;
          (adsByAdset[a.adset_id] ??= []).push({
            id: a.id,
            name: a.name,
            status: a.effective_status,
            ...slimMetrics(a),
            breaks_threshold: a.suggestion?.kill ? a.suggestion.reason : void 0
          });
        }
        const setsByCamp = {};
        for (const s of d.adsets){
          const ads = adsByAdset[s.id] || [];
          if (onlyActive && !live(s) && !(s.spend > 0)) continue;
          (setsByCamp[s.campaign_id] ??= []).push({
            id: s.id,
            name: s.name,
            status: s.effective_status,
            type: s.kind,
            daily_budget: s.daily_budget,
            ...slimMetrics(s),
            ads
          });
        }
        const campaigns = d.campaigns.filter((c)=>!onlyActive || live(c) || c.spend > 0).map((c)=>({
            id: c.id,
            name: c.name,
            status: c.effective_status,
            daily_budget: c.daily_budget,
            ...slimMetrics(c),
            ad_sets: setsByCamp[c.id] || []
          })).filter((c)=>c.ad_sets.length);
        return {
          account: acct.name,
          account_id: acct.id,
          range,
          note: "cost_per_result is cost per message for WhatsApp ads, per purchase for website ads. daily_budget is Naira.",
          campaigns
        };
      }
    case "propose_status_change":
      {
        if (![
          "owner",
          "admin",
          "buyer"
        ].includes(ctx.role)) return {
          error: "Only owners, admins and media buyers can change ads."
        };
        const acct = await accountFor(ctx, args?.ad_account_id);
        if ("error" in acct) return acct;
        if (![
          "campaign",
          "adset",
          "ad"
        ].includes(args?.level) || !/^\d+$/.test(String(args?.object_id))) return {
          error: "Invalid level or object_id."
        };
        if (![
          "PAUSED",
          "ACTIVE"
        ].includes(args?.status)) return {
          error: "status must be PAUSED or ACTIVE."
        };
        ctx.proposals.push({
          kind: "status",
          ad_account_id: acct.id,
          account_name: acct.name,
          level: args.level,
          object_id: String(args.object_id),
          object_name: String(args.object_name || ""),
          status: args.status,
          reason: String(args.reason || "").slice(0, 300)
        });
        return {
          ok: true,
          note: "Confirm card shown to the person. Not executed until they tap Confirm."
        };
      }
    case "propose_budget_change":
      {
        if (![
          "owner",
          "admin",
          "buyer"
        ].includes(ctx.role)) return {
          error: "Only owners, admins and media buyers can change ads."
        };
        const acct = await accountFor(ctx, args?.ad_account_id);
        if ("error" in acct) return acct;
        const nb = Number(args?.new_daily_budget);
        if (![
          "campaign",
          "adset"
        ].includes(args?.level) || !/^\d+$/.test(String(args?.object_id))) return {
          error: "Invalid level or object_id."
        };
        if (!Number.isFinite(nb) || nb < 500 || nb > 5e6) return {
          error: "new_daily_budget must be between ₦500 and ₦5,000,000."
        };
        ctx.proposals.push({
          kind: "budget",
          ad_account_id: acct.id,
          account_name: acct.name,
          level: args.level,
          object_id: String(args.object_id),
          object_name: String(args.object_name || ""),
          current_daily_budget: Number(args.current_daily_budget) || null,
          new_daily_budget: Math.round(nb),
          reason: String(args.reason || "").slice(0, 300)
        });
        return {
          ok: true,
          note: "Confirm card shown to the person. Not executed until they tap Confirm."
        };
      }
    case "list_ad_accounts":
      {
        let q = supabase.from("ad_accounts").select("id, name, nickname, status, balance_naira, balance_updated_at, low_balance_threshold_naira, media_buyer_id").eq("company_id", ctx.companyId);
        if (ctx.role === "buyer") q = q.eq("media_buyer_id", ctx.mediaBuyerId);
        const { data, error } = await q;
        if (error) return {
          error: error.message
        };
        return (data || []).map((a)=>({
            id: a.id,
            name: a.name || a.nickname || a.id,
            status: a.status,
            balance: fmtNaira(a.balance_naira),
            balance_last_updated: a.balance_updated_at,
            low_balance_threshold: a.low_balance_threshold_naira != null ? fmtNaira(a.low_balance_threshold_naira) : null
          }));
      }
    case "get_ad_account_performance":
      {
        const nameQuery = (args?.ad_account_name || "").toString().trim();
        if (!nameQuery) return {
          error: "ad_account_name is required."
        };
        const days = Math.min(Math.max(Number(args?.days) || 7, 1), 90);
        let acctQ = supabase.from("ad_accounts").select("id, name, nickname").eq("company_id", ctx.companyId).or(`name.ilike.%${nameQuery}%,nickname.ilike.%${nameQuery}%`);
        if (ctx.role === "buyer") acctQ = acctQ.eq("media_buyer_id", ctx.mediaBuyerId);
        const { data: accounts, error: acctErr } = await acctQ.limit(10);
        if (acctErr) return {
          error: acctErr.message
        };
        if (!accounts || accounts.length === 0) return {
          error: `No ad account matching "${nameQuery}" found.`
        };
        if (accounts.length > 1) {
          return {
            ambiguous: true,
            matches: accounts.map((a)=>a.name || a.nickname || a.id)
          };
        }
        const account = accounts[0];
        const range = days <= 1 ? "today" : days <= 3 ? "last3" : days <= 7 ? "last7" : days <= 30 ? "last30" : "lifetime";
        const live = await AM(ctx.authHeader, {
          action: "list",
          ad_account_id: account.id,
          range
        });
        if (live?.ok && Array.isArray(live.campaigns)) {
          const sum = (k)=>live.campaigns.reduce((t, c)=>t + Number(c[k] || 0), 0);
          const spend = sum("spend"), imp = sum("impressions"), clicks = sum("clicks"), msgs = sum("conversations"), buys = sum("purchases"), lpv = sum("landing_page_views"), reachSum = sum("reach");
          return {
            ad_account: account.name || account.nickname,
            source: "live from Meta",
            range_used: range,
            days_asked: days,
            spend: fmtNaira(spend),
            messages: msgs,
            purchases: buys,
            impressions: imp,
            link_clicks: clicks,
            cost_per_link_click: clicks ? fmtNaira(spend / clicks) : "n/a",
            landing_page_views: lpv,
            cost_per_landing_page_view: lpv ? fmtNaira(spend / lpv) : "n/a",
            cost_per_purchase: buys ? fmtNaira(spend / buys) : "n/a",
            cpm: imp ? fmtNaira(spend / imp * 1000) : "n/a",
            reach_sum_of_campaigns: reachSum,
            ctr_pct: imp ? (clicks / imp * 100).toFixed(2) : "0.00",
            per_campaign: live.campaigns.filter((c)=>Number(c.spend || 0) > 0).map((c)=>({
                campaign: c.name,
                status: c.effective_status,
                spend: fmtNaira(Number(c.spend || 0)),
                results: c.kind === "purchase" ? Number(c.purchases || 0) : c.kind === "lead" ? Number(c.leads || 0) : c.kind === "registration" ? Number(c.registrations || 0) : Number(c.conversations || 0),
                result_type: c.kind === "purchase" ? "purchases" : c.kind === "lead" ? "leads" : c.kind === "registration" ? "signups" : "messages",
                cost_per_result: c.cost_per_result != null ? fmtNaira(Number(c.cost_per_result)) : "n/a",
                landing_page_views: Number(c.landing_page_views || 0),
                cost_per_landing_page_view: c.cost_per_landing_page_view != null ? fmtNaira(Number(c.cost_per_landing_page_view)) : "n/a",
                link_clicks: Number(c.clicks || 0),
                cost_per_link_click: Number(c.clicks) > 0 ? fmtNaira(Number(c.spend) / Number(c.clicks)) : "n/a",
                link_ctr_pct: Number(c.impressions) > 0 ? (Number(c.clicks) / Number(c.impressions) * 100).toFixed(2) : "n/a",
                impressions: Number(c.impressions || 0)
              })),
            note: range === "lifetime" && days > 30 ? "Lifetime figures, because more than 30 days was asked." : void 0
          };
        }
        const { data: adSets } = await supabase.from("ad_sets").select("id, adset_name, status").eq("ad_account_id", account.id).eq("company_id", ctx.companyId);
        const adSetIds = (adSets || []).map((a)=>a.id);
        if (!adSetIds.length) return {
          ad_account: account.name || account.nickname,
          note: "This ad account has no ad sets yet, so there's no performance data."
        };
        const sinceIso = new Date(Date.now() - days * 24 * 3600 * 1e3).toISOString().slice(0, 10);
        const { data: metrics, error: metErr } = await supabase.from("daily_metrics").select("ad_set_id, spend_naira, impressions, clicks, ctr, orders, cost_per_order_naira, metric_date").in("ad_set_id", adSetIds).is("ad_set_ad_id", null).gte("metric_date", sinceIso);
        if (metErr) return {
          error: metErr.message
        };
        const adSetNameById = new Map((adSets || []).map((a)=>[
            a.id,
            a.adset_name
          ]));
        const perAdSet = /* @__PURE__ */ new Map();
        let totalSpend = 0, totalOrders = 0, totalImpressions = 0, totalClicks = 0;
        for (const m of metrics || []){
          totalSpend += Number(m.spend_naira || 0);
          totalOrders += Number(m.orders || 0);
          totalImpressions += Number(m.impressions || 0);
          totalClicks += Number(m.clicks || 0);
          const p = perAdSet.get(m.ad_set_id) || {
            spend: 0,
            orders: 0,
            impressions: 0,
            clicks: 0
          };
          p.spend += Number(m.spend_naira || 0);
          p.orders += Number(m.orders || 0);
          p.impressions += Number(m.impressions || 0);
          p.clicks += Number(m.clicks || 0);
          perAdSet.set(m.ad_set_id, p);
        }
        return {
          ad_account: account.name || account.nickname,
          period_days: days,
          spend: fmtNaira(totalSpend),
          orders: totalOrders,
          cost_per_order: totalOrders ? fmtNaira(totalSpend / totalOrders) : "n/a",
          ctr_pct: totalImpressions ? (totalClicks / totalImpressions * 100).toFixed(2) : "0.00",
          impressions: totalImpressions,
          clicks: totalClicks,
          per_ad_set: [
            ...perAdSet.entries()
          ].map(([id, p])=>({
              ad_set: adSetNameById.get(id) || id,
              status: (adSets || []).find((a)=>a.id === id)?.status,
              spend: fmtNaira(p.spend),
              orders: p.orders,
              cost_per_order: p.orders ? fmtNaira(p.spend / p.orders) : "n/a"
            }))
        };
      }
    case "query_data":
      {
        return await runQueryData(args, ctx);
      }
    case "get_wallet_balance":
      {
        const [{ data: buyers }, { data: payments }, { data: fundRequests }, { data: withdrawals }] = await Promise.all([
          supabase.from("media_buyers").select("id, name").eq("company_id", ctx.companyId),
          supabase.from("payments").select("media_buyer_id, amount_naira, source").eq("company_id", ctx.companyId).eq("status", "confirmed"),
          supabase.from("fund_requests").select("media_buyer_id, amount_naira, status").eq("company_id", ctx.companyId),
          supabase.from("admin_withdrawals").select("amount_naira, status").eq("company_id", ctx.companyId)
        ]);
        const per = {};
        for (const b of buyers || [])per[b.id] = {
          confirmed: 0,
          approved: 0,
          transferred: 0
        };
        let companyTopups = 0;
        for (const p of payments || []){
          if (p.media_buyer_id) {
            per[p.media_buyer_id] = per[p.media_buyer_id] || {
              confirmed: 0,
              approved: 0,
              transferred: 0
            };
            per[p.media_buyer_id].confirmed += Number(p.amount_naira || 0);
          } else if (p.source === "admin_topup") companyTopups += Number(p.amount_naira || 0);
        }
        let approvedTotal = 0, transferredTotal = 0;
        for (const f of fundRequests || []){
          if (f.status !== "approved" && f.status !== "transferred") continue;
          per[f.media_buyer_id] = per[f.media_buyer_id] || {
            confirmed: 0,
            approved: 0,
            transferred: 0
          };
          if (f.status === "approved") {
            per[f.media_buyer_id].approved += Number(f.amount_naira || 0);
            approvedTotal += Number(f.amount_naira || 0);
          } else {
            per[f.media_buyer_id].transferred += Number(f.amount_naira || 0);
            transferredTotal += Number(f.amount_naira || 0);
          }
        }
        const withdrawnTotal = (withdrawals || []).filter((w)=>w.status === "sent").reduce((s, w)=>s + Number(w.amount_naira || 0), 0);
        const { data: cw } = await supabase.rpc("company_wallet_balance", {
          p_company: ctx.companyId
        });
        const fundingWalletBalance = cw != null ? Number(cw) : companyTopups - approvedTotal - transferredTotal - withdrawnTotal;
        const spentOnRevoraAccounts = Math.max(0, companyTopups - approvedTotal - transferredTotal - withdrawnTotal - fundingWalletBalance);
        const { data: myRevoraWallet } = ctx.role === "buyer" && ctx.mediaBuyerId ? await supabase.rpc("buyer_wallet_balance", {
          p_buyer: ctx.mediaBuyerId
        }) : {
          data: null
        };
        if (ctx.role === "buyer") {
          const mine = ctx.mediaBuyerId ? per[ctx.mediaBuyerId] || {
            confirmed: 0,
            approved: 0,
            transferred: 0
          } : {
            confirmed: 0,
            approved: 0,
            transferred: 0
          };
          return {
            your_confirmed_revenue: fmtNaira(mine.confirmed),
            your_approved_not_yet_sent: fmtNaira(mine.approved),
            your_transferred_to_ad_account: fmtNaira(mine.transferred),
            your_revora_wallet: fmtNaira(Math.max(0, Number(myRevoraWallet ?? 0))),
            note: "your_revora_wallet pays for Revora ad accounts shared with you; the company funding wallet pays for requests on your own ad accounts."
          };
        }
        return {
          company_funding_wallet_balance: fmtNaira(fundingWalletBalance),
          company_total_topups: fmtNaira(companyTopups),
          approved_awaiting_transfer: fmtNaira(approvedTotal),
          already_transferred_to_ad_accounts: fmtNaira(transferredTotal),
          withdrawn_by_admin: fmtNaira(withdrawnTotal),
          spent_on_revora_ad_accounts_and_fees: fmtNaira(spentOnRevoraAccounts),
          per_buyer: (buyers || []).map((b)=>({
              name: b.name,
              confirmed_revenue: fmtNaira(per[b.id]?.confirmed || 0),
              approved_not_yet_sent: fmtNaira(per[b.id]?.approved || 0)
            }))
        };
      }
    case "request_funds":
      {
        if (ctx.role !== "buyer" || !ctx.mediaBuyerId) return {
          error: "Only a media buyer can request funds. This account isn't a buyer."
        };
        const amount = Number(args?.amount_naira);
        if (!amount || amount <= 0) return {
          error: "A valid positive amount_naira is required."
        };
        const accountNumber = (args?.account_number || "").toString().replace(/\s+/g, "");
        const bankNameQuery = (args?.bank_name || "").toString().trim().toLowerCase();
        if (!/^\d{10}$/.test(accountNumber) || !bankNameQuery) return {
          error: "I need the 10-digit account number and the bank that Meta shows for paying into the ad account. Ask the person for both."
        };
        const PAYSTACK_SECRET_KEY = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
        const bl = await fetch("https://api.paystack.co/bank?country=nigeria", {
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`
          }
        }).then((r2)=>r2.json()).catch(()=>null);
        const banks = bl?.data ?? [];
        const exact = banks.find((x)=>x.name.toLowerCase() === bankNameQuery);
        const found = exact ? [
          exact
        ] : banks.filter((x)=>x.name.toLowerCase().includes(bankNameQuery) || (x.slug || "").toLowerCase().includes(bankNameQuery));
        if (!found.length) return {
          error: `No bank matching "${args?.bank_name}" found.`
        };
        if (found.length > 1) return {
          ambiguous: true,
          matches: found.slice(0, 8).map((x)=>x.name)
        };
        const r = await fetch(`${SUPABASE_URL}/functions/v1/fund-request-submit`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${SERVICE_KEY}`,
            "x-internal-key": SERVICE_KEY
          },
          body: JSON.stringify({
            on_behalf_of: ctx.userId,
            action: "submit",
            amount_naira: amount,
            note: args?.note || null,
            account_number: accountNumber,
            bank_code: found[0].code
          })
        }).then((x)=>x.json()).catch(()=>null);
        if (!r) return {
          error: "Could not reach the funding service. Try again."
        };
        if (r.error) return {
          error: r.error
        };
        if (r.verified === false) return {
          error: `That account was not accepted: ${r.reason || "it did not resolve to Meta/Facebook"}${r.account_name ? ` (it belongs to ${r.account_name})` : ""}. Check the account number and bank Meta shows.`
        };
        return {
          ok: true,
          submitted: {
            amount: fmtNaira(amount),
            status: r.auto_sent ? "sent automatically" : "pending admin approval",
            note: args?.note || null
          },
          auto_note: r.auto_note || void 0
        };
      }
    case "list_pending_fund_requests":
      {
        if (ctx.role !== "owner" && ctx.role !== "admin") return {
          error: "Only an owner/admin can see pending fund requests."
        };
        const { data: requests, error } = await supabase.from("fund_requests").select("id, media_buyer_id, amount_naira, note, requested_at").eq("company_id", ctx.companyId).eq("status", "pending").order("requested_at", {
          ascending: true
        });
        if (error) return {
          error: error.message
        };
        const { data: buyers } = await supabase.from("media_buyers").select("id, name").eq("company_id", ctx.companyId);
        const nameById = new Map((buyers || []).map((b)=>[
            b.id,
            b.name
          ]));
        return (requests || []).map((r)=>({
            fund_request_id: r.id,
            buyer: nameById.get(r.media_buyer_id) || "Unknown",
            amount: fmtNaira(r.amount_naira),
            note: r.note,
            requested_at: r.requested_at
          }));
      }
    case "approve_fund_request":
      {
        if (ctx.role !== "owner" && ctx.role !== "admin") return {
          error: "Only an owner/admin can approve fund requests."
        };
        return {
          error: "Approving a fund request sends the money, so it needs your transfer PIN. Open the Wallet tab and tap 'Approve and send' on the request, and enter your PIN there. Nothing has been sent."
        };
      }
    case "resolve_bank_account":
      {
        if (ctx.role !== "owner" && ctx.role !== "admin") return {
          error: "Only an owner/admin can send money this way."
        };
        const accountNumber = (args?.account_number || "").toString().trim();
        const bankNameQuery = (args?.bank_name || "").toString().trim();
        const amount = Number(args?.amount_naira);
        if (!accountNumber || !bankNameQuery) return {
          error: "account_number and bank_name are required."
        };
        if (!amount || amount <= 0) return {
          error: "A valid positive amount_naira is required."
        };
        const PAYSTACK_SECRET_KEY = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
        if (!PAYSTACK_SECRET_KEY) return {
          error: "Paystack isn't configured yet (PAYSTACK_SECRET_KEY missing)."
        };
        const bankListRes = await fetch("https://api.paystack.co/bank?country=nigeria", {
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`
          }
        });
        const bankList = await bankListRes.json().catch(()=>null);
        if (!bankListRes.ok || !bankList?.data) return {
          error: "Could not load the bank list from Paystack."
        };
        const q = bankNameQuery.toLowerCase();
        const exact = bankList.data.find((b)=>b.name.toLowerCase() === q);
        const matches = exact ? [
          exact
        ] : bankList.data.filter((b)=>b.name.toLowerCase().includes(q) || (b.slug || "").toLowerCase().includes(q));
        if (!matches.length) return {
          error: `No bank matching "${bankNameQuery}" found.`
        };
        if (matches.length > 1) return {
          ambiguous: true,
          matches: matches.slice(0, 8).map((b)=>b.name)
        };
        const bank = matches[0];
        const resolveRes = await fetch(`https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bank.code)}`, {
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`
          }
        });
        const resolved = await resolveRes.json().catch(()=>null);
        if (!resolveRes.ok || !resolved?.data?.account_name) return {
          error: resolved?.message || "Could not verify this account. Double-check the account number and bank."
        };
        return {
          verified: true,
          account_number: accountNumber,
          bank_name: bank.name,
          bank_code: bank.code,
          account_name: resolved.data.account_name,
          amount_naira: amount,
          amount: fmtNaira(amount),
          note: args?.note || null
        };
      }
    case "resolve_meta_transfer_account":
      {
        return {
          error: "Media buyers don't send money themselves. Once an admin approves your request, Revora sends it to your Meta account for you."
        };
      }
    default:
      return {
        error: "Unknown tool: " + name
      };
  }
}
const TABLE_CONFIGS = {
  orders: {
    columns: [
      "id",
      "customer_name",
      "customer_phone",
      "customer_city",
      "customer_state",
      "product_name",
      "quantity",
      "order_value_naira",
      "order_status",
      "payment_method",
      "media_buyer_id",
      "delivery_agent_id",
      "assignment_status",
      "possible_duplicate",
      "followup_attempts",
      "ordered_at",
      "delivered_at"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "buyer",
      "customer_care",
      "delivery_agent"
    ],
    buyerCol: "media_buyer_id",
    deliveryCol: "delivery_agent_id",
    dateCol: "ordered_at",
    filterable: [
      "order_status",
      "media_buyer_id",
      "delivery_agent_id",
      "possible_duplicate",
      "assignment_status"
    ],
    searchCols: [
      "customer_name",
      "customer_phone"
    ]
  },
  ad_sets: {
    columns: [
      "id",
      "adset_name",
      "campaign_id",
      "creative_id",
      "status",
      "media_buyer_id",
      "ad_account_id",
      "budget_naira",
      "targeting_type",
      "created_at"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "buyer"
    ],
    buyerCol: "media_buyer_id",
    dateCol: "created_at",
    filterable: [
      "status",
      "media_buyer_id",
      "ad_account_id",
      "campaign_id"
    ],
    searchCols: [
      "adset_name"
    ]
  },
  daily_metrics: {
    columns: [
      "ad_set_id",
      "metric_date",
      "spend_naira",
      "impressions",
      "clicks",
      "ctr",
      "cpc_naira",
      "cpm_naira",
      "orders",
      "cost_per_order_naira",
      "frequency"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "buyer"
    ],
    dateCol: "metric_date",
    filterable: [
      "ad_set_id"
    ]
  },
  creative_assets: {
    columns: [
      "id",
      "headline",
      "file_name",
      "asset_type",
      "test_status",
      "campaign_name",
      "product_id",
      "uploaded_at"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "buyer"
    ],
    dateCol: "uploaded_at",
    filterable: [
      "test_status",
      "product_id"
    ],
    searchCols: [
      "headline",
      "file_name",
      "campaign_name"
    ]
  },
  products: {
    columns: [
      "id",
      "product_name",
      "default_order_value_naira",
      "currency",
      "is_active",
      "stock_on_hand",
      "low_stock_threshold",
      "destination_type"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "buyer",
      "customer_care"
    ],
    filterable: [
      "is_active"
    ],
    searchCols: [
      "product_name"
    ]
  },
  media_buyers: {
    columns: [
      "id",
      "name",
      "code",
      "active"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "buyer"
    ],
    filterable: [
      "active"
    ],
    searchCols: [
      "name"
    ]
  },
  pending_approvals: {
    columns: [
      "id",
      "approval_type",
      "reason",
      "status",
      "requested_at",
      "responded_at"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "buyer"
    ],
    dateCol: "requested_at",
    filterable: [
      "status",
      "approval_type"
    ]
  },
  voice_calls: {
    columns: [
      "id",
      "order_id",
      "status",
      "summary",
      "needs_human",
      "duration_secs",
      "created_at"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "customer_care"
    ],
    dateCol: "created_at",
    filterable: [
      "status",
      "needs_human"
    ]
  },
  website_leads: {
    columns: [
      "id",
      "name",
      "phone",
      "product_name",
      "city",
      "state",
      "package",
      "status",
      "created_at"
    ],
    allowedRoles: [
      "owner",
      "admin",
      "customer_care"
    ],
    dateCol: "created_at",
    filterable: [
      "status"
    ],
    searchCols: [
      "name",
      "phone"
    ]
  }
};
async function runQueryData(args, ctx) {
  const table = (args?.table || "").toString();
  const cfg = TABLE_CONFIGS[table];
  if (!cfg) return {
    error: `Unknown table "${table}". Allowed: ${Object.keys(TABLE_CONFIGS).join(", ")}`
  };
  if (!cfg.allowedRoles.includes(ctx.role)) return {
    error: `Your role (${ctx.role}) isn't allowed to query ${table}.`
  };
  let q = supabase.from(table).select(cfg.columns.join(", ")).eq("company_id", ctx.companyId);
  if (table === "daily_metrics") q = q.is("ad_set_ad_id", null);
  if (ctx.role === "buyer" && cfg.buyerCol) q = q.eq(cfg.buyerCol, ctx.mediaBuyerId);
  if (ctx.role === "delivery_agent") {
    if (table !== "orders" || !cfg.deliveryCol) return {
      error: "As a delivery agent you can only query your own orders."
    };
    q = q.eq(cfg.deliveryCol, ctx.deliveryAgentId);
  }
  if (table === "daily_metrics" && ctx.role === "buyer") {
    const { data: myAdSets } = await supabase.from("ad_sets").select("id").eq("company_id", ctx.companyId).eq("media_buyer_id", ctx.mediaBuyerId);
    const ids = (myAdSets || []).map((a)=>a.id);
    if (!ids.length) return [];
    q = q.in("ad_set_id", ids);
  }
  const filters = args?.filters && typeof args.filters === "object" ? args.filters : {};
  for (const [col, val] of Object.entries(filters)){
    if (!cfg.filterable.includes(col)) continue;
    q = Array.isArray(val) ? q.in(col, val) : q.eq(col, val);
  }
  if (args?.search && cfg.searchCols?.length) {
    const term = String(args.search).trim();
    if (term) q = q.or(cfg.searchCols.map((c)=>`${c}.ilike.%${term}%`).join(","));
  }
  if (args?.days && cfg.dateCol) {
    const sinceDate = new Date(Date.now() - Math.min(Number(args.days) || 7, 365) * 24 * 3600 * 1e3).toISOString();
    q = q.gte(cfg.dateCol, cfg.dateCol === "metric_date" ? sinceDate.slice(0, 10) : sinceDate);
  }
  const limit = Math.min(Math.max(Number(args?.limit) || 20, 1), 50);
  q = q.limit(limit);
  if (cfg.dateCol) q = q.order(cfg.dateCol, {
    ascending: false
  });
  const { data, error } = await q;
  if (error) return {
    error: error.message
  };
  return data;
}
async function buildAdminContext(companyId, sinceIso) {
  const [{ data: buyers }, { data: adSets }, { data: metrics }, { data: orders }, { data: calls }, { data: approvals }, { data: creatives }] = await Promise.all([
    supabase.from("media_buyers").select("id, name, code").eq("company_id", companyId).eq("active", true),
    supabase.from("ad_sets").select("id, adset_name, media_buyer_id, creative_id, status, campaign_id").eq("company_id", companyId).limit(500),
    supabase.from("daily_metrics").select("ad_set_id, spend_naira, orders, ctr, cost_per_order_naira, metric_date").eq("company_id", companyId).is("ad_set_ad_id", null).gte("metric_date", sinceIso.slice(0, 10)).limit(2e3),
    supabase.from("orders").select("id, media_buyer_id, ad_set_id, creative_id, order_status, order_value_naira, possible_duplicate, followup_attempts, ordered_at").eq("company_id", companyId).gte("ordered_at", sinceIso).limit(2e3),
    supabase.from("voice_calls").select("status, needs_human").eq("company_id", companyId).gte("created_at", sinceIso).limit(2e3),
    supabase.from("pending_approvals").select("id").eq("company_id", companyId).eq("status", "pending"),
    supabase.from("creative_assets").select("id, headline, file_name").eq("company_id", companyId).or("uploaded_by.is.null,uploaded_by.neq.ai_chat").limit(500)
  ]);
  const adSetById = new Map((adSets || []).map((a)=>[
      a.id,
      a
    ]));
  const creativeById = new Map((creatives || []).map((c)=>[
      c.id,
      c
    ]));
  const buyerStats = /* @__PURE__ */ new Map();
  for (const b of buyers || [])buyerStats.set(b.id, {
    name: b.name,
    code: b.code,
    spend: 0,
    orders: 0,
    delivered: 0,
    value: 0
  });
  for (const m of metrics || []){
    const buyerId = adSetById.get(m.ad_set_id)?.media_buyer_id;
    if (buyerId && buyerStats.has(buyerId)) buyerStats.get(buyerId).spend += Number(m.spend_naira || 0);
  }
  for (const o of orders || []){
    if (o.media_buyer_id && buyerStats.has(o.media_buyer_id)) {
      const s = buyerStats.get(o.media_buyer_id);
      s.orders++;
      s.value += Number(o.order_value_naira || 0);
      if (o.order_status === "delivered") s.delivered++;
    }
  }
  const ordersByAdSet = /* @__PURE__ */ new Map();
  const ordersByCreative = /* @__PURE__ */ new Map();
  for (const o of orders || []){
    if (o.ad_set_id) ordersByAdSet.set(o.ad_set_id, (ordersByAdSet.get(o.ad_set_id) || 0) + 1);
    if (o.creative_id) ordersByCreative.set(o.creative_id, (ordersByCreative.get(o.creative_id) || 0) + 1);
  }
  const topAdSets = [
    ...ordersByAdSet.entries()
  ].sort((a, b)=>b[1] - a[1]).slice(0, 8).map(([id, n])=>({
      ad_set: adSetById.get(id)?.adset_name || id,
      orders: n
    }));
  const topCreatives = [
    ...ordersByCreative.entries()
  ].sort((a, b)=>b[1] - a[1]).slice(0, 8).map(([id, n])=>({
      creative: creativeById.get(id)?.headline || creativeById.get(id)?.file_name || id,
      orders: n
    }));
  const callStatusCounts = {};
  let needsHuman = 0;
  for (const c of calls || []){
    callStatusCounts[c.status] = (callStatusCounts[c.status] || 0) + 1;
    if (c.needs_human) needsHuman++;
  }
  return {
    period: "last 7 days",
    buyers: [
      ...buyerStats.values()
    ].map((s)=>({
        name: s.name,
        code: s.code,
        spend: fmtNaira(s.spend),
        orders: s.orders,
        delivered: s.delivered,
        order_value: fmtNaira(s.value),
        cpa: s.orders ? fmtNaira(s.spend / s.orders) : "n/a"
      })),
    top_ad_sets_by_orders: topAdSets,
    top_creatives_by_orders: topCreatives,
    ai_call_agent_outcomes_last_7_days: callStatusCounts,
    calls_flagged_needing_a_human: needsHuman,
    pending_approvals_awaiting_review: (approvals || []).length,
    possible_duplicate_orders: (orders || []).filter((o)=>o.possible_duplicate).length,
    orders_stuck_after_followup_attempts: (orders || []).filter((o)=>(o.followup_attempts || 0) > 0).length,
    total_orders_last_7_days: (orders || []).length
  };
}
async function buildBuyerContext(companyId, mediaBuyerId, sinceIso) {
  if (!mediaBuyerId) return {
    note: "This account isn't linked to a media buyer profile yet, so there's no campaign/order data to show."
  };
  const [{ data: adSets }, { data: creatives }, { data: orders }] = await Promise.all([
    supabase.from("ad_sets").select("id, adset_name, creative_id, status").eq("company_id", companyId).eq("media_buyer_id", mediaBuyerId).limit(300),
    supabase.from("creative_assets").select("id, headline, file_name").eq("company_id", companyId).or("uploaded_by.is.null,uploaded_by.neq.ai_chat").limit(300),
    supabase.from("orders").select("id, order_status, order_value_naira, ad_set_id, creative_id, ordered_at, delivery_agent_id, assignment_status").eq("company_id", companyId).eq("media_buyer_id", mediaBuyerId).gte("ordered_at", sinceIso).limit(1e3)
  ]);
  const adSetIds = (adSets || []).map((a)=>a.id);
  const { data: metrics } = adSetIds.length ? await supabase.from("daily_metrics").select("ad_set_id, spend_naira, ctr, cost_per_order_naira, orders, metric_date").in("ad_set_id", adSetIds).is("ad_set_ad_id", null).gte("metric_date", sinceIso.slice(0, 10)).limit(2e3) : {
    data: []
  };
  const adSetById = new Map((adSets || []).map((a)=>[
      a.id,
      a
    ]));
  const creativeById = new Map((creatives || []).map((c)=>[
      c.id,
      c
    ]));
  const totalSpend = (metrics || []).reduce((s, m)=>s + Number(m.spend_naira || 0), 0);
  const avgCtr = (metrics || []).length ? (metrics || []).reduce((s, m)=>s + Number(m.ctr || 0), 0) / (metrics || []).length : 0;
  const ordersByAdSet = /* @__PURE__ */ new Map();
  for (const o of orders || [])if (o.ad_set_id) ordersByAdSet.set(o.ad_set_id, (ordersByAdSet.get(o.ad_set_id) || 0) + 1);
  const topAdSets = [
    ...ordersByAdSet.entries()
  ].sort((a, b)=>b[1] - a[1]).slice(0, 5).map(([id, n])=>({
      ad_set: adSetById.get(id)?.adset_name || id,
      orders: n,
      creative: creativeById.get(adSetById.get(id)?.creative_id)?.headline || null
    }));
  const orderIds = (orders || []).map((o)=>o.id);
  const { data: calls } = orderIds.length ? await supabase.from("voice_calls").select("order_id, status").in("order_id", orderIds).gte("created_at", sinceIso).limit(1e3) : {
    data: []
  };
  const callStatusCounts = {};
  for (const c of calls || [])callStatusCounts[c.status] = (callStatusCounts[c.status] || 0) + 1;
  const ordersWithDeliveryAgent = (orders || []).filter((o)=>o.delivery_agent_id).length;
  const ordersAwaitingRiderAcceptance = (orders || []).filter((o)=>o.assignment_status === "offered").length;
  return {
    period: "last 7 days",
    campaigns_summary: {
      active_ad_sets: (adSets || []).filter((a)=>a.status === "active" || a.status === "ACTIVE").length,
      total_ad_sets: (adSets || []).length,
      spend: fmtNaira(totalSpend),
      avg_ctr_pct: avgCtr.toFixed(2)
    },
    top_ad_sets_by_orders: topAdSets,
    orders_summary: {
      total: (orders || []).length,
      delivered: (orders || []).filter((o)=>o.order_status === "delivered").length,
      pending: (orders || []).filter((o)=>o.order_status === "pending").length,
      value: fmtNaira((orders || []).reduce((s, o)=>s + Number(o.order_value_naira || 0), 0))
    },
    ai_call_agent_on_new_orders: {
      calls_made: (calls || []).length,
      outcomes: callStatusCounts,
      note: "Every new order automatically gets an AI call attempt to confirm it; outcomes are also visible to Customer Care in the Support Queue, and confirmed orders move to a delivery agent for dispatch."
    },
    delivery_handoff: {
      orders_assigned_to_a_delivery_agent: ordersWithDeliveryAgent,
      orders_awaiting_rider_acceptance: ordersAwaitingRiderAcceptance
    }
  };
}
async function buildCareContext(companyId, sinceIso) {
  const { data: orders } = await supabase.from("orders").select("id, customer_name, customer_phone, order_status, possible_duplicate, followup_attempts, ordered_at").eq("company_id", companyId).gte("ordered_at", sinceIso).limit(1e3);
  const orderById = new Map((orders || []).map((o)=>[
      o.id,
      o
    ]));
  const { data: calls } = await supabase.from("voice_calls").select("order_id, status, summary, red_flags, needs_human, created_at").eq("company_id", companyId).gte("created_at", sinceIso).order("created_at", {
    ascending: false
  }).limit(500);
  const needsAttention = (calls || []).filter((c)=>c.needs_human || c.status === "failed" || c.status === "no_answer").slice(0, 20).map((c)=>({
      customer: orderById.get(c.order_id)?.customer_name || "Unknown",
      phone: orderById.get(c.order_id)?.customer_phone || null,
      call_status: c.status,
      needs_human: c.needs_human,
      red_flags: c.red_flags,
      summary: c.summary
    }));
  const duplicates = (orders || []).filter((o)=>o.possible_duplicate).map((o)=>({
      customer: o.customer_name,
      phone: o.customer_phone,
      status: o.order_status
    }));
  const stuck = (orders || []).filter((o)=>(o.followup_attempts || 0) > 0).map((o)=>({
      customer: o.customer_name,
      phone: o.customer_phone,
      status: o.order_status,
      followup_attempts: o.followup_attempts
    }));
  return {
    period: "last 7 days",
    calls_needing_a_human_right_now: needsAttention,
    possible_duplicate_orders: duplicates,
    stuck_orders_after_followup_attempts: stuck,
    totals: {
      orders_last_7_days: (orders || []).length,
      calls_last_7_days: (calls || []).length
    }
  };
}
async function buildDeliveryContext(companyId, deliveryAgentId, sinceIso) {
  if (!deliveryAgentId) return {
    note: "This account isn't linked to a delivery agent profile yet."
  };
  const { data: orders } = await supabase.from("orders").select("id, customer_name, customer_city, order_status, assignment_status, order_value_naira, ordered_at").eq("company_id", companyId).eq("delivery_agent_id", deliveryAgentId).gte("ordered_at", sinceIso).limit(500);
  return {
    period: "last 7 days",
    awaiting_your_acceptance: (orders || []).filter((o)=>o.assignment_status === "offered").map((o)=>({
        customer: o.customer_name,
        city: o.customer_city
      })),
    active_deliveries: (orders || []).filter((o)=>o.assignment_status === "accepted" && o.order_status !== "delivered").length,
    delivered_this_period: (orders || []).filter((o)=>o.order_status === "delivered").length
  };
}
