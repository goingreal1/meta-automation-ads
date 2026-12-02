// Pattern finder, version 2 (replaces learn_patterns in ads-manager, which judged ads as winner/loser against one median and so found nothing).
// What changed:
//  - Only campaigns with at least `learn_min_orders` purchases (default 5) are learned from.
//  - Only sales ads (judged on purchases). Conversation ads are not part of this.
//  - Within an ad account, the cheapest third (cost per purchase) are winners and the dearest third are losers; ads with no purchase after spending
//    at least twice the median cost are losers too. The middle is left out. That gives a real mix of winners and losers to compare.
// Reads learn_anatomy, writes learn_lessons (same shape as before). dry_run returns what it would save and writes nothing.
const PL = { minDecided: 15, minGroup: 6, z: 1.5, lift: 1.3 };
const bucketOf = (n, cuts, labels) => { for (let i = 0; i < cuts.length; i++) if (n < cuts[i]) return labels[i]; return labels[cuts.length]; };
// deno-lint-ignore no-explicit-any
function adFeatures(a: any) {
  const cr = a.creative ?? {}, cs = a.campaign_settings ?? {}, ss = a.adset_settings ?? {}, tg = ss.targeting ?? {};
  const f: Record<string, string | null> = {};
  f["Creative format"] = cr.kind ?? null;
  f["Button"] = cr.cta ?? null;
  const dest = String(ss.destination_type ?? "").toUpperCase();
  f["Where it sends people"] = /WHATSAPP/.test(dest) || /WHATSAPP/.test(cr.message_destination ?? "") ? "WhatsApp" : /MESSENGER/.test(dest) ? "Messenger" : /INSTAGRAM/.test(dest) ? "Instagram chat" : /ON_AD/.test(dest) ? "Lead form" : "Website";
  f["Campaign goal"] = cs.objective ?? null;
  f["Budget set on"] = (cs.daily_budget || cs.lifetime_budget) ? "campaign (CBO)" : "ad set (ABO)";
  f["Optimisation goal"] = ss.optimization_goal ?? null;
  f["Bid strategy"] = cs.bid_strategy ?? ss.bid_strategy ?? null;
  f["Placements"] = (tg.facebook_positions || tg.instagram_positions) ? ((tg.facebook_positions ?? []).length + (tg.instagram_positions ?? []).length <= 3 ? "a few chosen" : "many chosen") : "automatic";
  const amin = Number(tg.age_min) || 18, amax = Number(tg.age_max) || 65;
  f["Youngest age targeted"] = bucketOf(amin, [25, 35, 45], ["18-24", "25-34", "35-44", "45+"]);
  f["Age range width"] = bucketOf(amax - amin, [15, 30], ["narrow (under 15 years)", "medium (15-29 years)", "wide (30+ years)"]);
  const gn = tg.genders ?? [];
  f["Gender"] = gn.length === 1 ? (gn[0] === 1 ? "men only" : "women only") : "all genders";
  f["Country"] = (tg.geo_locations?.countries ?? [])[0] ?? null;
  const pt = String(cr.primary_text ?? "");
  if (pt) {
    f["Ad text length"] = bucketOf(pt.length, [300, 800], ["short (under 300 characters)", "medium (300-800)", "long (800+)"]);
    f["Ad text uses tick marks"] = /[✅✔☑]/.test(pt) ? "yes" : "no";
    f["Ad text mentions pay on delivery"] = /pay on delivery|cash on delivery|\bcod\b|pay when/i.test(pt) ? "yes" : "no";
    f["Ad text opens with a question"] = /\?/.test(pt.split(/\n/)[0] ?? "") ? "yes" : "no";
    f["Ad text mentions a price"] = /(₦|NGN|KSh|\$)\s?\d|\b\d{1,3},\d{3}\b/.test(pt) ? "yes" : "no";
    f["Ad text creates urgency"] = /limited|hurry|today only|before (it|stock)|running out|last chance|selling fast|don'?t wait/i.test(pt) ? "yes" : "no";
  }
  const hl = String(cr.headline ?? "");
  if (hl) f["Headline in all capitals"] = hl.replace(/[^A-Za-z]/g, "").length > 4 && hl === hl.toUpperCase() ? "yes" : "no";
  if (a.page_title || a.page_words) {
    f["Landing page length"] = bucketOf(Number(a.page_words) || 0, [800, 1500, 2500], ["short (under 800 words)", "medium (800-1500)", "long (1500-2500)", "very long (2500+)"]);
    const sg = a.page_signals ?? {};
    f["Page has testimonials"] = sg.testimonials ? "yes" : "no";
    f["Page offers pay on delivery"] = sg.pay_on_delivery ? "yes" : "no";
    f["Page has a money-back guarantee"] = sg.guarantee ? "yes" : "no";
    f["Page creates urgency"] = sg.urgency ? "yes" : "no";
    f["Page has free delivery"] = sg.free_delivery ? "yes" : "no";
    f["Page has an order form on it"] = (sg.forms ?? 0) > 0 ? "yes" : "no";
    f["Page has video"] = (sg.videos ?? 0) > 0 ? "yes" : "no";
  }
  // deno-lint-ignore no-explicit-any
  const md = (a.media ?? []).map((m: any) => m.seen).filter((d: any) => d && d.style)[0];
  if (md) {
    f["What the creative looks like"] = md.style;
    f["Creative shows people"] = md.people && !/^none/i.test(md.people) ? "yes" : "no";
    f["Words on the creative"] = bucketOf(String(md.text_on_media ?? "").length, [20, 120], ["almost none", "some", "a lot"]);
  }
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v != null && v !== "")) as Record<string, string>;
}
const HOWTO: Record<string, string> = {
  "Creative format": "Use more of this format in the next test, and put less budget behind the formats that trail.",
  "Button": "Make this button your default for similar offers.",
  "Where it sends people": "Test sending more traffic to this destination.",
  "Budget set on": "Prefer this budget setup when launching similar campaigns.",
  "Placements": "Keep this placement style for similar campaigns.",
  "Landing page length": "Match this page length when you build or choose a page.",
  "Ad text length": "Aim for this length when writing ad text.",
  "What the creative looks like": "Make more creatives in this style and fewer in the styles that trail.",
};
const pctText = (x: number) => Math.round(x * 100) + "%";
// deno-lint-ignore no-explicit-any
export async function patternsV2(admin: any, dryRun: boolean) {
  const { data: minRow } = await admin.from("app_secrets").select("value").eq("key", "learn_min_orders").maybeSingle();
  const MIN_ORDERS = Math.max(1, Number(minRow?.value) || 5);
  const { data: off } = await admin.from("companies").select("id").eq("learning_enabled", false);
  const skip = new Set((off ?? []).map((c: { id: string }) => c.id));
  // deno-lint-ignore no-explicit-any
  const rows: any[] = [];
  for (let from = 0;; from += 1000) {
    const { data } = await admin.from("learn_anatomy").select("*").range(from, from + 999);
    if (!data?.length) break; rows.push(...data); if (data.length < 1000) break;
  }
  const campPurch = new Map<string, number>();
  for (const a of rows) campPurch.set(`${a.ad_account_id}|${a.campaign_id}`, (campPurch.get(`${a.ad_account_id}|${a.campaign_id}`) ?? 0) + (Number(a.purchases) || 0));
  const eligible = rows.filter((a) => !skip.has(a.company_id) && (campPurch.get(`${a.ad_account_id}|${a.campaign_id}`) ?? 0) >= MIN_ORDERS);
  const isMsg = (a: { adset_settings?: { destination_type?: string }; creative?: { message_destination?: string } }) => /WHATSAPP|MESSENGER|INSTAGRAM/i.test(a.adset_settings?.destination_type ?? "") || /WHATSAPP/i.test(a.creative?.message_destination ?? "");
  const ads = eligible.filter((a) => Number(a.spend) > 0 && !isMsg(a));
  const byAcct = new Map<string, typeof ads>();
  for (const a of ads) byAcct.set(a.ad_account_id, [...(byAcct.get(a.ad_account_id) ?? []), a]);
  const decided: { a: (typeof ads)[number]; win: boolean }[] = [];
  for (const [, list] of byAcct) {
    const cpa = (a: (typeof ads)[number]) => Number(a.spend) / (Number(a.purchases) || 1);
    const bought = list.filter((a) => Number(a.purchases) >= 1).sort((x, y) => cpa(x) - cpa(y));
    if (bought.length < 3) continue;
    const med = cpa(bought[Math.floor(bought.length / 2)]);
    const third = Math.max(1, Math.floor(bought.length / 3));
    bought.slice(0, third).forEach((a) => decided.push({ a, win: true }));
    bought.slice(bought.length - third).forEach((a) => decided.push({ a, win: false }));
    list.filter((a) => !(Number(a.purchases) >= 1) && Number(a.spend) >= med * 2).forEach((a) => decided.push({ a, win: false }));
  }
  const report: Record<string, unknown> = {
    min_orders: MIN_ORDERS, ads_read: rows.length,
    campaigns_with_enough_orders: new Set(eligible.map((a) => `${a.ad_account_id}|${a.campaign_id}`)).size,
    sales_ads_in_those: ads.length, decided: decided.length, winners: decided.filter((d) => d.win).length, needed_to_find_patterns: PL.minDecided,
  };
  // deno-lint-ignore no-explicit-any
  const compute = (set: typeof decided, scope: string, companyId: string | null): any[] => {
    const N = set.length; if (N < PL.minDecided) return [];
    const W = set.filter((d) => d.win).length, base = W / N; if (base < 0.05 || base > 0.95) return [];
    const groups = new Map<string, { k: string; v: string; n: number; w: number; cos: Set<string>; camps: Set<string> }>();
    for (const d of set) for (const [k, v] of Object.entries(adFeatures(d.a))) {
      const key = k + "\u0000" + v; const g = groups.get(key) ?? { k, v, n: 0, w: 0, cos: new Set<string>(), camps: new Set<string>() };
      g.n++; if (d.win) g.w++; g.cos.add(d.a.company_id); g.camps.add(d.a.campaign_id); groups.set(key, g);
    }
    // deno-lint-ignore no-explicit-any
    const out: any[] = [];
    for (const g of groups.values()) {
      if (g.n < PL.minGroup || N - g.n < PL.minGroup) continue;
      if (g.camps.size < 3) continue; // ads in one campaign look alike, so a pattern must show up in several campaigns
      if (scope === "global" && g.cos.size < 2) continue;
      const rate = g.w / g.n, z = (rate - base) / Math.sqrt(base * (1 - base) / g.n), lift = rate / base;
      const positive = z >= PL.z && lift >= PL.lift, negative = z <= -PL.z && lift <= 1 / PL.lift;
      if (!positive && !negative) continue;
      const confidence = Math.abs(z) >= 2.5 && g.n >= 30 && g.camps.size >= 8 ? "high" : Math.abs(z) >= 2 && g.n >= 15 && g.camps.size >= 5 ? "medium" : "low";
      const claim = positive
        ? `${g.k}: "${g.v}" is among the cheaper ads more often. ${pctText(rate)} of ${g.n} sales ads with it were in the cheapest third, against ${pctText(base)} overall (${lift.toFixed(1)}x), across ${g.camps.size} campaigns.`
        : `${g.k}: "${g.v}" is among the cheaper ads less often. Only ${pctText(rate)} of ${g.n} sales ads with it were in the cheapest third, against ${pctText(base)} overall, across ${g.camps.size} campaigns.`;
      out.push({ scope, company_id: companyId, segment: "sales ads (judged on purchases)", feature: g.k, value: g.v, direction: positive ? "positive" : "negative", n: g.n, winners: g.w, rate, baseline: base, lift, z, companies: g.cos.size, confidence, claim,
        how_to: positive ? (HOWTO[g.k] ?? "Try more of this in your next test.") : "Test it against an option that works better." });
    }
    return out.sort((x, y) => Math.abs(y.z) - Math.abs(x.z)).slice(0, 25);
  };
  // deno-lint-ignore no-explicit-any
  let found: any[] = compute(decided, "global", null);
  const byCo = new Map<string, typeof decided>();
  for (const d of decided) byCo.set(d.a.company_id, [...(byCo.get(d.a.company_id) ?? []), d]);
  for (const [co, set] of byCo) found = found.concat(compute(set, "company", co));
  report.lessons_found = found.length;
  if (dryRun) return { ok: true, ...report, preview: found.slice(0, 12).map((l) => ({ scope: l.scope, confidence: l.confidence, claim: l.claim })) };
  const { data: old } = await admin.from("learn_lessons").select("id, scope, company_id, segment, feature, value, confirmed, failed, status").neq("status", "retired");
  const keyOf = (l: { scope: string; company_id?: string | null; segment?: string | null; feature: string; value: string }) => `${l.scope}|${l.company_id ?? ""}|${l.segment ?? "all"}|${l.feature}|${l.value}`;
  const seen = new Set<string>();
  for (const l of found) {
    seen.add(keyOf(l));
    // deno-lint-ignore no-explicit-any
    const prev = (old ?? []).find((o: any) => keyOf(o) === keyOf(l));
    const row = { ...l, status: "active", last_checked: new Date().toISOString(), evidence: { decided: decided.length, min_orders: MIN_ORDERS } };
    const { error } = prev ? await admin.from("learn_lessons").update({ ...row, confirmed: (prev.confirmed ?? 0) + 1 }).eq("id", prev.id) : await admin.from("learn_lessons").insert({ ...row, confirmed: 1 });
    if (error) console.error("learn_lessons save:", error.message);
  }
  // deno-lint-ignore no-explicit-any
  for (const o of (old ?? []) as any[]) if (!seen.has(keyOf(o))) {
    const failed = (o.failed ?? 0) + 1;
    await admin.from("learn_lessons").update({ failed, status: failed >= 2 ? "retired" : "weak", last_checked: new Date().toISOString() }).eq("id", o.id);
  }
  return { ok: true, ...report };
}
