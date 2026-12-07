import { createClient } from "jsr:@supabase/supabase-js@2";
// multi-tools: ONE launch on two or three platforms (Meta, TikTok, Snapchat) with ONE combined Launch card.
// A tool group of the Revora MCP router that runs inside the mcp function itself (see groupCall there). It only checks and saves a combined plan;
// the person's tap on the card (or the WhatsApp button) launches it (see _shared/multi-launch.ts, used by mcp and launch-wa).
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(SUPABASE_URL, SERVICE_KEY);
const ADS_LAMBDA = (Deno.env.get("ADS_LAMBDA_URL") ?? "https://4en5xkmzt3oqcdchof35xkaarq0qjkql.lambda-url.af-south-1.on.aws").replace(/\/+$/, "");
const str = (d)=>({ type: "string", description: d });
const OBJ = (properties, required = [])=>({ type: "object", properties, required, additionalProperties: false });
async function snapCall(route, body, c) {
  try {
    const r = await fetch(`${ADS_LAMBDA}${route}`, { method: "POST", headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const t = await r.text();
    let j;
    try { j = JSON.parse(t); } catch { j = { error: `Unexpected reply (${r.status})` }; }
    return { ok: r.ok, status: r.status, j };
  } catch (e) {
    return { ok: false, status: 0, j: { error: "Could not reach the ad platform service. Try again in a moment." } };
  }
}
const ttAges = (lo, hi)=>{
  const g = [["AGE_18_24", 18, 24], ["AGE_25_34", 25, 34], ["AGE_35_44", 35, 44], ["AGE_45_54", 45, 54], ["AGE_55_100", 55, 100]];
  const out = g.filter(([, a, b])=>b >= lo && a <= hi).map(([x])=>x);
  return out.length === 5 ? undefined : out;
};
const money = (n, cur)=>`${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${cur ?? ""}`.trim();
// Ad accounts the person can pick from on one platform. When there is more than one and none was chosen, the tool asks instead of using a default.
async function accountChoices(platform, companyId) {
  const { data } = await admin.from("platform_connections").select("ad_accounts").eq("company_id", companyId).eq("platform", platform).eq("status", "active");
  const seen = new Set();
  return (data ?? []).flatMap((x)=>x.ad_accounts ?? []).filter((ac)=>ac?.id && !seen.has(String(ac.id)) && !!seen.add(String(ac.id))).map((ac)=>({ id: String(ac.id), name: ac.name, currency: ac.currency, pixels: (ac.pixels ?? []).map((px)=>({ id: px.id, name: px.name })) }));
}

const TOOLS = [
  {
    name: "launch_on_platforms",
    title: "LAUNCH on two or three platforms at once (one combined card)",
    description: "Use this ONLY when the person wants the SAME campaign on TWO or THREE of Meta, TikTok, Snapchat. For ONE platform use that platform's own tool (plan_campaign + launch_plan for Meta, launch_tiktok_campaign, launch_snapchat_campaign). Nothing is created and no money is spent here: every platform is checked, and ONE combined plan is saved. Then call launch_plan with the returned plan_id: the person gets ONE combined Launch card (and a WhatsApp message with Launch / Cancel buttons) and a single tap launches every platform together. If Meta is included, first make the Meta plan with plan_campaign (it gives plan_id) and pass it here as meta_plan_id. Budgets are per platform, each in its own ad account's currency (list_tiktok_accounts / list_snapchat_accounts); never convert. TikTok needs VIDEO; Snapchat takes pictures or video (video must be 9:16, at least 3 s). Ages, gender and country are shared; the Meta part keeps whatever its plan says. ALWAYS ask the person which ad account each platform should use (and which pixel for sales or leads); if you leave it out and they have several, the tool answers with the choices and creates nothing.",
    inputSchema: OBJ({
      platforms: { type: "array", items: { type: "string", enum: ["meta", "tiktok", "snapchat"] }, description: "Two or three of: meta, tiktok, snapchat." },
      name: str("Campaign name, up to 100 characters."),
      goal: { type: "string", enum: ["traffic", "sales", "leads"], description: "Same goal on TikTok and Snapchat. sales and leads need a pixel on that ad account. Meta uses its own plan." },
      url: str("Where people land after tapping the ad. Must start with https://."),
      media: {
        type: "array",
        description: "Pictures and videos for TikTok and Snapchat (https links from list_creatives preview_url). Each: url, type (video or image).",
        items: { type: "object", properties: { url: str("https link"), type: { type: "string", enum: ["video", "image"] } }, required: ["url", "type"], additionalProperties: false }
      },
      text: str("TikTok ad text, up to 100 characters."),
      headline: str("Snapchat headline, up to 34 characters, different from the brand name."),
      cta: { type: "string", enum: ["SHOP_NOW", "ORDER_NOW", "LEARN_MORE", "SIGN_UP", "BOOK_NOW", "GET_NOW"], description: "Button. Default SHOP_NOW." },
      budgets: { type: "object", description: "Daily budget for each non-Meta platform, in that ad account's own currency: { tiktok: number, snapchat: number }. Meta's budget is in its plan.", properties: { tiktok: { type: "number" }, snapchat: { type: "number" } }, additionalProperties: false },
      country: str("Two-letter country code for TikTok and Snapchat, for example NG. Default NG."),
      min_age: { type: "number", description: "Default 18." },
      max_age: { type: "number", description: "Default 50 (Snapchat's top)." },
      gender: { type: "string", enum: ["MALE", "FEMALE"], description: "Leave out for everyone." },
      meta_plan_id: str("Required when meta is one of the platforms: the plan_id from plan_campaign."),
      tiktok_ad_account_id: str("Optional: TikTok ad account id. The default one is used."),
      tiktok_account_id: str("Optional: the TikTok account the ad runs as."),
      pixel_id: str("Optional TikTok pixel id."),
      snapchat_ad_account_id: str("Optional: Snapchat ad account id. The default one is used."),
      start_time: str("Optional schedule for TikTok and Snapchat, ISO 8601 with the Lagos offset, at least 15 minutes ahead. Meta's start is in its plan."),
      paused: { type: "boolean", description: "True only if the person wants TikTok and Snapchat created switched OFF. Never combine with start_time." }
    }, ["platforms", "name", "goal"]),
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    write: true,
    heavy: true,
    run: async (a, c)=>{
      if (!["owner", "admin", "buyer"].includes(c.role)) return { error: "Your role cannot use ad platforms." };
      const want = [...new Set((Array.isArray(a?.platforms) ? a.platforms : []).map((x)=>String(x).toLowerCase()))].filter((x)=>["meta", "tiktok", "snapchat"].includes(x));
      if (want.length < 2) return { error: "This tool is for two or three platforms. For one platform use that platform's own tool: plan_campaign + launch_plan for Meta, launch_tiktok_campaign, or launch_snapchat_campaign." };
      if (a?.paused === true && a?.start_time) return { error: "Pick one: either schedule it (start_time) or create it paused. Ask the person which they want." };
      if (a?.start_time && !(Date.parse(a.start_time) > Date.now() + 15 * 60000)) return { error: "start_time must be a valid date at least 15 minutes from now (ISO 8601 with the Lagos offset)." };
      const media = Array.isArray(a?.media) ? a.media.filter((m)=>m && /^https:\/\//i.test(String(m.url ?? ""))) : [];
      const videos = media.filter((m)=>m.type === "video"), country = String(a?.country ?? "NG").toUpperCase();
      const minAge = Math.max(13, Math.round(Number(a?.min_age) || 18)), maxAge = Math.min(50, Math.round(Number(a?.max_age) || 50));
      const problems = [];
      let metaPlan = null;
      if (want.includes("meta")) {
        const { data: mp } = await admin.from("ai_plans").select("id, status, plan").eq("id", String(a?.meta_plan_id ?? "")).eq("company_id", c.companyId).maybeSingle();
        if (!mp || mp.status !== "draft") problems.push("Meta: the Meta plan was not found or is no longer a draft. Make it with plan_campaign first and pass its plan_id as meta_plan_id.");
        else metaPlan = mp;
      }
      // Which ad account for each platform: ask when there is more than one, never pick a default silently.
      const ask = [];
      for (const [plat, given] of [["tiktok", a?.tiktok_ad_account_id], ["snapchat", a?.snapchat_ad_account_id]]) {
        if (!want.includes(plat) || given) continue;
        const list = await accountChoices(plat, c.companyId);
        if (list.length > 1) ask.push({ platform: plat, ad_accounts: list });
      }
      if (ask.length) return { launched: false, needs_info: true, question: "Which ad account should each platform use? Ask the person, then call this tool again with tiktok_ad_account_id and/or snapchat_ad_account_id (and pixel_id for TikTok sales or leads). Meta uses the ad account of its plan.", choices: ask, note: "Nothing was created." };
      const extras = {}, lines = [], cards = {};
      if (want.includes("tiktok")) {
        const budget = Number(a?.budgets?.tiktok);
        if (!videos.length) problems.push("TikTok: needs at least one video in media.");
        else if (!(budget > 0)) problems.push("TikTok: pass budgets.tiktok (daily budget in the TikTok ad account's currency).");
        else {
          const body = {
            name: a?.name, goal: a?.goal, budget_level: "campaign", budget, paused: a?.paused === true, start_time: a?.start_time, ad_account_id: a?.tiktok_ad_account_id,
            groups: [{ name: "Ad group 1", pixel_id: a?.pixel_id, country, ages: ttAges(minAge, maxAge), gender: a?.gender ? `GENDER_${a.gender}` : undefined,
              ads: videos.map((m, i)=>({ name: `Ad ${i + 1}`, video_url: m.url, text: a?.text ?? a?.name, cta: a?.cta === "GET_NOW" ? "SHOP_NOW" : a?.cta, url: a?.url, identity_id: a?.tiktok_account_id })) }]
          };
          const r = await snapCall("/tiktok/launch", { ...body, dry_run: true }, c);
          if (!r.ok || !r.j?.card) problems.push(`TikTok: ${r.j?.error ?? "the TikTok service did not answer"}`);
          else { extras.tiktok = body; cards.tiktok = r.j.card; }
        }
      }
      if (want.includes("snapchat")) {
        const budget = Number(a?.budgets?.snapchat);
        if (!media.length) problems.push("Snapchat: needs at least one picture or video in media.");
        else if (!(budget > 0)) problems.push("Snapchat: pass budgets.snapchat (daily budget in the Snapchat ad account's currency).");
        else if (!a?.url) problems.push("Snapchat: pass url.");
        else {
          const body = {
            name: a?.name, url: a?.url, ads: media.map((m, i)=>({ media_url: m.url, headline: String(a?.headline ?? a?.name).slice(0, 34), name: `Ad ${i + 1}` })), daily_budget: budget, goal: a?.goal,
            countries: [country.toLowerCase()], min_age: minAge, max_age: maxAge, gender: a?.gender, cta: a?.cta, start_time: a?.start_time, ad_account_id: a?.snapchat_ad_account_id, paused: a?.paused === true, fit_tall: true
          };
          const r = await snapCall("/snap/preview", body, c);
          if (!r.ok || !r.j?.card) problems.push(`Snapchat: ${r.j?.error ?? "the Snapchat service did not answer"}`);
          else { extras.snapchat = body; cards.snapchat = r.j.card; }
        }
      }
      if (problems.length) return { launched: false, error: problems.join(" | "), note: "Nothing was created and no money is spent. Tell the person plainly what to fix, then call this tool again. Do not launch the platforms one by one instead." };
      const state = (w)=>w === "live" || w === "active" ? "goes live after the platform reviews it" : w;
      const summary = [];
      if (metaPlan) {
        const sets = Array.isArray(metaPlan.plan?.adsets) ? metaPlan.plan.adsets : [];
        const mb = sets.reduce((n, s)=>n + (Number(s?.budget_naira) || 0), 0) || Number(metaPlan.plan?.daily_budget) || 0;
        summary.push({ platform: "meta", amount: mb, currency: "NGN", line: `Meta · ${mb ? money(mb, "NGN") + "/day" : "see plan"} · ${sets.length} ad set${sets.length === 1 ? "" : "s"} · ${metaPlan.plan?.launch_paused === true ? "starts paused" : "goes live on approval"}` });
      }
      if (cards.tiktok) summary.push({ platform: "tiktok", amount: Number(cards.tiktok.daily_budget), currency: cards.tiktok.currency, line: `TikTok · ${money(cards.tiktok.daily_budget, cards.tiktok.currency)}/day · ${cards.tiktok.ad_groups?.flatMap((g)=>g.ads).length ?? videos.length} ad(s) · ${state(cards.tiktok.will_be)}` });
      if (cards.snapchat) summary.push({ platform: "snapchat", amount: Number(cards.snapchat.daily_budget), currency: cards.snapchat.currency, line: `Snapchat · ${money(cards.snapchat.daily_budget, cards.snapchat.currency)}/day · ${cards.snapchat.ads?.length ?? media.length} ad(s) · ${state(cards.snapchat.will_be)}` });
      let planId = metaPlan?.id;
      if (metaPlan) {
        const { error: ue } = await admin.from("ai_plans").update({ plan: { ...metaPlan.plan, extras, extras_summary: summary, extras_done: {} } }).eq("id", metaPlan.id).eq("company_id", c.companyId);
        if (ue) return { launched: false, error: ue.message };
      } else {
        const { data: ins, error: ie } = await admin.from("ai_plans").insert({
          company_id: c.companyId, user_id: c.userId, status: "draft",
          plan: { campaign_name: a?.name, objective: a?.goal, multi_only: true, adsets: [], ads: [], launch_paused: a?.paused === true, extras, extras_summary: summary, extras_done: {} }
        }).select("id").single();
        if (ie || !ins) return { launched: false, error: ie?.message ?? "Could not save the combined plan." };
        planId = ins.id;
        if (a?.start_time) await admin.from("ai_plan_options").upsert({ plan_id: planId, company_id: c.companyId, start_time: a.start_time }, { onConflict: "plan_id" }).then(()=>{}, ()=>{});
      }
      const names = { meta: "Meta", tiktok: "TikTok", snapchat: "Snapchat" };
      const card_markdown = "| | |\n|---|---|\n" + [["Campaign", a?.name], ["Platforms", want.map((x)=>names[x]).join(" + ")], ...summary.map((s)=>[names[s.platform], s.line.replace(/^[A-Za-z]+ · /, "")]),
        ...(summary.filter((x)=>x.amount > 0).length > 1 ? [["Total per day", (()=>{ const by = {}; for (const x of summary) if (x.amount > 0) by[x.currency] = (by[x.currency] ?? 0) + x.amount; return Object.entries(by).map(([c, n])=>money(n, c)).join(" + "); })()]] : []),
        ["Who sees it", `${country} · ages ${minAge}-${maxAge} · ${a?.gender ? a.gender.toLowerCase() : "everyone"} (TikTok and Snapchat)`]].map(([x, y])=>`| ${x} | ${String(y).replace(/\|/g, "/")} |`).join("\n");
      return {
        launched: false, combined: true, plan_id: planId, platforms: want, card_markdown,
        next: `NOTHING has been created and no money is spent. Show card_markdown exactly as given. Then call launch_plan with plan_id ${planId} (without person_approved): the person gets ONE combined Launch card, plus a WhatsApp message with Launch and Cancel buttons, and one tap launches ${want.map((x)=>names[x]).join(", ")} together. Say that in two short lines. Never launch the platforms one by one.`
      };
    }
  }
];
const BY_NAME = new Map(TOOLS.map((t)=>[t.name, t]));
// The router calls this instead of fetching a separate function (the project is at its function limit).
export async function multiGroup(b: any) {
  if (b?.action === "list") return {
    group: "mcp-multi",
    tools: TOOLS.map((t)=>({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: t.annotations, meta: t.meta, write: t.write, heavy: t.heavy }))
  };
  if (b?.action === "call") {
    const t = BY_NAME.get(String(b?.tool ?? ""));
    if (!t) return { error: "unknown_tool" };
    let out;
    try { out = await t.run(b?.args && typeof b.args === "object" ? b.args : {}, b.ctx); } catch (e) { out = { error: e.message }; }
    return { out };
  }
  return { error: "bad_action" };
}
