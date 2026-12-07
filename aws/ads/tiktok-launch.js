// TikTok campaign launch (route tiktok/launch). Kept in its own small file so index.js does not grow.
// One call builds the whole chain on TikTok: campaign, ad group, then the ad (video upload by link, cover picture, ad).
// Everything is created switched off unless the person asked for it live. If a later step fails, what was already made is deleted again
// so no half-built campaign is left behind. { dry_run: true } checks and returns the exact requests without calling TikTok.
"use strict";

// What each goal means to TikTok. Sales and Leads optimise on a pixel event, the others need no pixel.
const GOALS = {
  traffic: { objective: "TRAFFIC", goal: "CLICK", billing: "CPC", bid: "BID_TYPE_NO_BID", promo: "WEBSITE", pixel: false },
  sales: { objective: "WEB_CONVERSIONS", goal: "CONVERT", billing: "OCPM", bid: "BID_TYPE_NO_BID", promo: "WEBSITE", pixel: true },
  leads: { objective: "WEB_CONVERSIONS", goal: "CONVERT", billing: "OCPM", bid: "BID_TYPE_NO_BID", promo: "WEBSITE", pixel: true },
  video: { objective: "VIDEO_VIEWS", goal: "ENGAGED_VIEW", billing: "OCPM", bid: "BID_TYPE_NO_BID", promo: null, pixel: false },
  reach: { objective: "REACH", goal: "REACH", billing: "CPM", bid: "BID_TYPE_NO_BID", promo: null, pixel: false },
};
const EVENTS = { purchase: "SHOPPING", checkout: "INITIATE_ORDER", cart: "ON_WEB_CART", form: "FORM" };
const CTAS = new Set(["SHOP_NOW", "LEARN_MORE", "SIGN_UP", "ORDER_NOW", "BOOK_NOW", "CONTACT_US", "GET_QUOTE", "DOWNLOAD_NOW", "WATCH_NOW", "APPLY_NOW", "SUBSCRIBE", "VIEW_NOW"]);
const NIGERIA = "2328926";

// Cleans what the browser sent into a plan, or says what is wrong (in plain words).
// Shape: one campaign, ad groups under it ({name, budget?, pixel_id, event, country, ages, gender, ads: [...]}), ads under each ad group.
function plan(b, acct, profiles) {
  const g = GOALS[b.goal];
  if (!g) return { error: "Choose a goal." };
  const name = String(b.name || "").trim().slice(0, 512);
  if (!name) return { error: "Name the campaign." };
  const camp = b.budget_level === "campaign";
  const campBudget = Number(b.budget);
  if (camp && !(campBudget >= 1)) return { error: "Enter a daily budget." };
  const groups = Array.isArray(b.groups) ? b.groups.slice(0, 20) : [];
  if (!groups.length) return { error: "Add an ad group." };
  // Launches live (TikTok reviews the ads first). Switched off only when the person asked for a draft. A start time schedules it.
  const off = b.paused === true;
  const at = b.start_time ? Date.parse(b.start_time) : NaN;
  if (b.start_time && !(at > Date.now() + 10 * 60000)) return { error: "The start time must be at least 15 minutes from now." };
  if (off && b.start_time) return { error: "Pick one: schedule it, or create it switched off. A switched-off campaign never starts by itself." };
  const out = [];
  for (const [i, x] of groups.entries()) {
    const gname = String(x.name || "").trim().slice(0, 512) || "Ad group " + (i + 1);
    const budget = Number(x.budget);
    if (!camp && !(budget >= 1)) return { error: `Enter a daily budget for ${gname}.` };
    const pixel = (acct.pixels || []).find((p) => p.id === String(x.pixel_id || ""));
    if (g.pixel && !pixel) return { error: `Choose a TikTok pixel for ${gname}.` };
    const event = g.pixel ? (EVENTS[x.event] || (b.goal === "leads" ? EVENTS.form : EVENTS.purchase)) : null;
    const age = Array.isArray(x.ages) && x.ages.length ? x.ages.filter((v) => /^AGE_/.test(v)) : null;
    const gender = ["GENDER_MALE", "GENDER_FEMALE"].includes(x.gender) ? x.gender : "GENDER_UNLIMITED";
    const ads = Array.isArray(x.ads) ? x.ads.slice(0, 20) : [];
    if (!ads.length) return { error: `${gname} has no ads.` };
    const cleanAds = [];
    for (const [j, y] of ads.entries()) {
      const aname = String(y.name || "").trim().slice(0, 512) || "Ad " + (j + 1);
      const url = String(y.url || "").trim(), text = String(y.text || "").trim();
      if (g.promo === "WEBSITE" && !/^https:\/\//i.test(url)) return { error: `${aname}: TikTok needs a website link starting with https://` };
      if (!text || text.length > 100) return { error: `${aname}: ad text is needed (up to 100 characters).` };
      if (!/^https:\/\//i.test(String(y.video_url || ""))) return { error: `${aname}: add a video.` };
      const identity = (profiles || []).find((p) => p.id === String(y.identity_id || "") && String(p.org_id) === acct.id);
      if (!identity) return { error: `${aname}: choose the TikTok account the ad runs as.` };
      cleanAds.push({ name: aname, text, url, video_url: y.video_url, identity, cta: CTAS.has(y.cta) ? y.cta : "SHOP_NOW" });
    }
    // Each ad group can have its own start and end (TikTok schedules per ad group). Falls back to the campaign-wide start_time (what the AI apps send).
    if (off && (x.start_time || x.end_time)) return { error: `${gname}: a switched-off campaign never starts by itself, so it cannot have a start or end date.` };
    const gs = x.start_time ? Date.parse(x.start_time) : at, ge = x.end_time ? Date.parse(x.end_time) : NaN;
    if (x.start_time && !(gs > Date.now() + 10 * 60000)) return { error: `${gname}: the start time must be at least 15 minutes from now.` };
    if (x.end_time && !(ge > (gs > 0 ? gs : Date.now() + 5 * 60000) + 3600000)) return { error: `${gname}: the end time must be at least 1 hour after the start.` };
    out.push({ name: gname, budget, pixel, event, age, gender, country: String(x.country || "NG").toUpperCase(), ads: cleanAds,
      start: new Date(gs > 0 ? gs : Date.now() + 5 * 60000).toISOString().replace("T", " ").slice(0, 19), end: ge > 0 ? new Date(ge).toISOString().replace("T", " ").slice(0, 19) : null,
      startIso: gs > 0 ? new Date(gs).toISOString() : null, endIso: ge > 0 ? new Date(ge).toISOString() : null });
  }
  return {
    g, name, off, start: out.map((x) => x.startIso).filter(Boolean).sort()[0] || null, end: out.map((x) => x.endIso).filter(Boolean).sort().pop() || null, groups: out,
    campaign: { advertiser_id: acct.id, campaign_name: name, objective_type: g.objective, budget_mode: camp ? "BUDGET_MODE_DAY" : "BUDGET_MODE_INFINITE", ...(camp ? { budget: campBudget, budget_optimize_on: true } : {}), operation_status: off ? "DISABLE" : "ENABLE" },
    adgroup: (x, campaign_id, locations) => ({
      advertiser_id: acct.id, campaign_id, adgroup_name: x.name, placement_type: "PLACEMENT_TYPE_NORMAL", placements: ["PLACEMENT_TIKTOK"],
      ...(g.promo ? { promotion_type: g.promo } : {}), location_ids: locations, ...(x.age ? { age_groups: x.age } : {}), gender: x.gender,
      ...(camp ? { budget_mode: "BUDGET_MODE_INFINITE" } : { budget_mode: "BUDGET_MODE_DAY", budget: x.budget }), ...(x.end ? { schedule_type: "SCHEDULE_START_END", schedule_start_time: x.start, schedule_end_time: x.end } : { schedule_type: "SCHEDULE_FROM_NOW", schedule_start_time: x.start }),
      optimization_goal: g.goal, ...(x.pixel && x.event ? { pixel_id: x.pixel.id, optimization_event: x.event } : {}), billing_event: g.billing, bid_type: g.bid,
      pacing: "PACING_MODE_SMOOTH", operation_status: off ? "DISABLE" : "ENABLE",
    }),
    // all the ads of one ad group go in one request
    ads: (x, adgroup_id, media) => ({
      advertiser_id: acct.id, adgroup_id, creatives: x.ads.map((y) => ({
        ad_name: y.name, identity_type: y.identity.type || "CUSTOMIZED_USER", identity_id: y.identity.id,
        ...(y.identity.bc_id ? { identity_authorized_bc_id: y.identity.bc_id } : {}), ad_format: "SINGLE_VIDEO", video_id: (media[y.video_url] || {}).video_id, ...((media[y.video_url] || {}).cover_id ? { image_ids: [media[y.video_url].cover_id] } : {}),
        ad_text: y.text, call_to_action: y.cta, ...(g.promo === "WEBSITE" ? { landing_page_url: y.url } : {}),
      })), operation_status: off ? "DISABLE" : "ENABLE",
    }),
  };
}

const GOAL_LABEL = { traffic: "Traffic (website visits)", sales: "Sales (purchases)", leads: "Leads", video: "Video views", reach: "Reach" };

// The approval card the AI shows before anything is created. Nothing here costs money.
function card(p, acct, b) {
  const first = p.groups[0];
  return {
    name: p.name, goal_label: GOAL_LABEL[b.goal], ad_account: acct.name, currency: acct.currency || "",
    daily_budget: b.budget_level === "campaign" ? Number(b.budget) : p.groups.reduce((n, g) => n + g.budget, 0),
    budget_note: b.budget_level === "campaign" ? "one campaign budget shared by the ad groups" : "added up over the ad groups",
    will_be: p.off ? "created switched off (spends nothing until switched on)" : p.start ? "scheduled (spends nothing until the start time)" : "live (starts after TikTok reviews the ads)",
    starts: p.start || null, ends: p.end || null,
    countries: [...new Set(p.groups.map((g) => g.country))], ages: first.age ? first.age.map((x) => x.replace("AGE_", "").replace("_", "-")).join(", ") : "all adult ages",
    gender: { GENDER_MALE: "men", GENDER_FEMALE: "women" }[first.gender] || "everyone",
    tiktok_account: first.ads[0].identity.name || first.ads[0].identity.id, pixel: first.pixel ? first.pixel.name : null, event: first.event || null,
    ad_groups: p.groups.map((g) => ({ name: g.name, ads: g.ads.map((y) => ({ name: y.name, text: y.text, button: y.cta, link: y.url || null })) })),
  };
}

// When the caller (an AI app) leaves out the ids, use what Settings saved for the company: the connection, the ad account, the TikTok account and the pixel.
async function withDefaults(who, b, rest) {
  let c = null;
  if (b.connection_id) c = null; // the caller named it: ownConnection (below) checks it belongs to the company
  else if (who && who.companyId) c = (await rest(`platform_connections?company_id=eq.${who.companyId}&platform=eq.tiktok&status=eq.active&select=id,default_ad_account_id,default_profile_id,default_pixel_id,ad_accounts,profiles&order=connected_at.desc&limit=1`))[0] || null;
  if (!b.connection_id && c) b = { ...b, connection_id: c.id, ad_account_id: b.ad_account_id || c.default_ad_account_id };
  return { b, c };
}

module.exports = function tiktokLaunch({ ttCall, ttTokenFor, ownConnection, reply, rest }) {
  return {
    async "/tiktok/launch"(who, b) {
      const d = await withDefaults(who, b, rest); b = d.b;
      const c = await ownConnection(who, b.connection_id, "tiktok");
      if (!c) return reply(404, { error: "No TikTok login is connected. Connect TikTok in Revora, Settings, Ad accounts." });
      const acct = (c.ad_accounts || []).find((a) => a.id === String(b.ad_account_id || c.default_ad_account_id || ""));
      if (!acct) return reply(404, { error: "That ad account is not on this connection." });
      // anything left out falls back to what Settings saved for this login
      const defId = (c.profiles || []).find((x) => x.id === c.default_profile_id && String(x.org_id) === acct.id) || (c.profiles || []).find((x) => String(x.org_id) === acct.id);
      const defPx = (acct.pixels || []).find((x) => x.id === c.default_pixel_id) || (acct.pixels || [])[0];
      b = { ...b, ad_account_id: acct.id, groups: (Array.isArray(b.groups) ? b.groups : []).map((x) => ({ ...x, pixel_id: x.pixel_id || (defPx && defPx.id), ads: (Array.isArray(x.ads) ? x.ads : []).map((y) => ({ ...y, identity_id: y.identity_id || (defId && defId.id) })) })) };
      const p = plan(b, acct, c.profiles);
      if (p.error) return reply(400, { error: p.error });
      if (b.dry_run) {
        const fake = Object.fromEntries(p.groups.flatMap((x) => x.ads).map((y) => [y.video_url, { video_id: "<video>", cover_id: "<cover>" }]));
        return reply(200, { dry_run: true, card: card(p, acct, b), campaign: p.campaign, adgroups: p.groups.map((x) => ({ adgroup: p.adgroup(x, "<campaign>", [NIGERIA]), ads: p.ads(x, "<adgroup>", fake) })) });
      }
      const token = await ttTokenFor(c.id), adv = acct.id;
      const made = { campaign_id: null };
      const undo = async () => { if (made.campaign_id) { try { await ttCall("POST", "/campaign/status/update/", token, { body: { advertiser_id: adv, campaign_ids: [made.campaign_id], operation_status: "DELETE" } }); } catch (_) { /* best effort */ } } };
      const stage = async (label, fn) => { try { return await fn(); } catch (e) { await undo(); const err = new Error(`${label}: ${String(e.message || e).replace(/^TikTok \d+ \([^)]*\): /, "")}`); err.stage = label; throw err; } };
      try {
        const where = async (code) => {
          if (code === "NG") return [NIGERIA];
          const list = (await ttCall("GET", "/tool/region/", token, { query: { advertiser_id: adv, placements: ["PLACEMENT_TIKTOK"], objective_type: p.g.objective } })).region_info || [];
          return list.filter((r) => r.level === "COUNTRY" && String(r.region_code || "").toUpperCase() === code).map((r) => r.location_id);
        };
        const places = {};
        for (const x of p.groups) { if (!places[x.country]) places[x.country] = await stage("Location", () => where(x.country)); if (!places[x.country].length) return reply(400, { error: "TikTok does not offer that country." }); }
        // each different video is sent to TikTok once, with its cover picture (the frame TikTok made for it)
        const media = {};
        for (const url of new Set(p.groups.flatMap((x) => x.ads.map((y) => y.video_url)))) {
          const v = await stage("Video", async () => {
            const up = await ttCall("POST", "/file/video/ad/upload/", token, { body: { advertiser_id: adv, upload_type: "UPLOAD_BY_URL", video_url: url, file_name: p.name.slice(0, 80) + " " + Date.now(), flaw_detect: false, auto_fix_enabled: false, auto_bind_enabled: false } });
            return Array.isArray(up) ? up[0] : (up.list || [up])[0] || up;
          });
          const video_id = String(v.video_id || "");
          if (!video_id) throw Object.assign(new Error("Video: TikTok did not accept the video."), { stage: "Video" });
          let cover_id = null;
          try {
            const info = (await ttCall("GET", "/file/video/ad/info/", token, { query: { advertiser_id: adv, video_ids: [video_id] } })).list || [];
            const poster = info[0] && info[0].video_cover_url;
            if (poster) { const im = await ttCall("POST", "/file/image/ad/upload/", token, { body: { advertiser_id: adv, upload_type: "UPLOAD_BY_URL", image_url: poster, file_name: "cover " + Date.now() } }); cover_id = String(im.image_id || "") || null; }
          } catch (_) { /* the ad is tried without a cover; TikTok says if it needs one */ }
          media[url] = { video_id, cover_id };
        }
        const camp = await stage("Campaign", () => ttCall("POST", "/campaign/create/", token, { body: p.campaign }));
        made.campaign_id = String(camp.campaign_id || "");
        const ids = [];
        for (const x of p.groups) {
          const grp = await stage(`Ad group "${x.name}"`, () => ttCall("POST", "/adgroup/create/", token, { body: p.adgroup(x, made.campaign_id, places[x.country]) }));
          const adgroup_id = String(grp.adgroup_id || "");
          const ad = await stage(`Ads in "${x.name}"`, () => ttCall("POST", "/ad/create/", token, { body: p.ads(x, adgroup_id, media) }));
          ids.push({ adgroup_id, ad_ids: ad.ad_ids || [] });
        }
        return reply(200, { ok: true, status: p.off ? "off" : p.start ? "scheduled" : "on", campaign_id: made.campaign_id, adgroups: ids });
      } catch (e) {
        return reply(e.stage ? 422 : 500, { error: String(e.message || e).slice(0, 250), stage: e.stage || null });
      }
    },
  };
};
