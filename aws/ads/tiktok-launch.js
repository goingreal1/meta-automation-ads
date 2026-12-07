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
function plan(b, acct) {
  const g = GOALS[b.goal];
  if (!g) return { error: "Choose a goal." };
  const name = String(b.name || "").trim().slice(0, 512);
  if (!name) return { error: "Name the campaign." };
  const budget = Number(b.budget);
  if (!(budget >= 1)) return { error: "Enter a daily budget." };
  const url = String(b.url || "").trim();
  if (g.promo === "WEBSITE" && !/^https:\/\//i.test(url)) return { error: "TikTok needs a website link starting with https://" };
  const pixel = (acct.pixels || []).find((x) => x.id === String(b.pixel_id || ""));
  if (g.pixel && !pixel) return { error: "Choose a TikTok pixel for this goal." };
  const event = g.pixel ? (EVENTS[b.event] || (b.goal === "leads" ? EVENTS.form : EVENTS.purchase)) : null;
  const text = String(b.text || "").trim();
  if (!text || text.length > 100) return { error: "Ad text is needed (up to 100 characters)." };
  if (!/^https:\/\//i.test(String(b.video_url || ""))) return { error: "Add a video for the ad." };
  const cta = CTAS.has(b.cta) ? b.cta : "SHOP_NOW";
  const age = Array.isArray(b.ages) && b.ages.length ? b.ages.filter((x) => /^AGE_/.test(x)) : null;
  const gender = ["GENDER_MALE", "GENDER_FEMALE"].includes(b.gender) ? b.gender : "GENDER_UNLIMITED";
  const camp = b.budget_level === "campaign";
  const start = new Date(Date.now() + 5 * 60000).toISOString().replace("T", " ").slice(0, 19); // TikTok wants UTC "YYYY-MM-DD HH:MM:SS", not in the past
  const off = b.paused !== false; // switched off unless the person said otherwise
  return {
    g, name, budget, url, pixel, event, text, cta, off,
    campaign: { advertiser_id: acct.id, campaign_name: name, objective_type: g.objective, budget_mode: camp ? "BUDGET_MODE_DAY" : "BUDGET_MODE_INFINITE", ...(camp ? { budget } : {}), operation_status: off ? "DISABLE" : "ENABLE" },
    adgroup: (campaign_id, locations) => ({
      advertiser_id: acct.id, campaign_id, adgroup_name: name + " · ad group", placement_type: "PLACEMENT_TYPE_NORMAL", placements: ["PLACEMENT_TIKTOK"],
      ...(g.promo ? { promotion_type: g.promo } : {}), location_ids: locations, ...(age ? { age_groups: age } : {}), gender,
      ...(camp ? {} : { budget_mode: "BUDGET_MODE_DAY", budget }), schedule_type: "SCHEDULE_FROM_NOW", schedule_start_time: start,
      optimization_goal: g.goal, ...(pixel ? { pixel_id: pixel.id, optimization_event: event } : {}), billing_event: g.billing, bid_type: g.bid,
      pacing: "PACING_MODE_SMOOTH", operation_status: off ? "DISABLE" : "ENABLE",
    }),
    ad: (adgroup_id, identity, video_id, cover_id) => ({
      advertiser_id: acct.id, adgroup_id, creatives: [{
        ad_name: name + " · ad", identity_type: identity.type || "CUSTOMIZED_USER", identity_id: identity.id,
        ...(identity.bc_id ? { identity_authorized_bc_id: identity.bc_id } : {}), ad_format: "SINGLE_VIDEO", video_id, ...(cover_id ? { image_ids: [cover_id] } : {}),
        ad_text: text, call_to_action: cta, ...(g.promo === "WEBSITE" ? { landing_page_url: url } : {}),
      }], operation_status: off ? "DISABLE" : "ENABLE",
    }),
  };
}

module.exports = function tiktokLaunch({ ttCall, ttTokenFor, ownConnection, reply }) {
  return {
    async "/tiktok/launch"(who, b) {
      const c = await ownConnection(who, b.connection_id, "tiktok");
      if (!c) return reply(404, { error: "Connection not found." });
      const acct = (c.ad_accounts || []).find((a) => a.id === String(b.ad_account_id || ""));
      if (!acct) return reply(404, { error: "That ad account is not on this connection." });
      const p = plan(b, acct);
      if (p.error) return reply(400, { error: p.error });
      const identity = (c.profiles || []).find((x) => x.id === String(b.identity_id || "") && String(x.org_id) === acct.id);
      if (!identity) return reply(400, { error: "Choose the TikTok account the ad runs as." });
      if (b.dry_run) return reply(200, { dry_run: true, campaign: p.campaign, adgroup: p.adgroup("<campaign>", [NIGERIA]), ad: p.ad("<adgroup>", identity, "<video>", "<cover>") });

      const token = await ttTokenFor(c.id), adv = acct.id;
      const made = { campaign_id: null };
      const undo = async () => { if (made.campaign_id) { try { await ttCall("POST", "/campaign/status/update/", token, { body: { advertiser_id: adv, campaign_ids: [made.campaign_id], operation_status: "DELETE" } }); } catch (_) { /* best effort */ } } };
      const stage = async (label, fn) => { try { return await fn(); } catch (e) { await undo(); const err = new Error(`${label}: ${String(e.message || e).replace(/^TikTok \d+ \([^)]*\): /, "")}`); err.stage = label; throw err; } };
      try {
        const places = String(b.country || "NG").toUpperCase() === "NG" ? [NIGERIA] : (await stage("Location", async () => (await ttCall("GET", "/tool/region/", token, { query: { advertiser_id: adv, placements: ["PLACEMENT_TIKTOK"], objective_type: p.g.objective } })).region_info || []).filter((r) => r.level === "COUNTRY" && String(r.region_code || "").toUpperCase() === String(b.country).toUpperCase()).map((r) => r.location_id));
        if (!places.length) return reply(400, { error: "TikTok does not offer that country." });
        const v = await stage("Video", async () => {
          const up = await ttCall("POST", "/file/video/ad/upload/", token, { body: { advertiser_id: adv, upload_type: "UPLOAD_BY_URL", video_url: b.video_url, file_name: p.name.slice(0, 80) + " " + Date.now(), flaw_detect: false, auto_fix_enabled: false, auto_bind_enabled: false } });
          const row = Array.isArray(up) ? up[0] : (up.list || [up])[0] || up;
          return row;
        });
        const video_id = String(v.video_id || "");
        if (!video_id) throw Object.assign(new Error("Video: TikTok did not accept the video."), { stage: "Video" });
        let cover_id = null; // TikTok wants a cover picture: use the frame it made for the video
        try {
          const info = (await ttCall("GET", "/file/video/ad/info/", token, { query: { advertiser_id: adv, video_ids: [video_id] } })).list || [];
          const poster = info[0] && info[0].video_cover_url;
          if (poster) { const im = await ttCall("POST", "/file/image/ad/upload/", token, { body: { advertiser_id: adv, upload_type: "UPLOAD_BY_URL", image_url: poster, file_name: "cover " + Date.now() } }); cover_id = String(im.image_id || "") || null; }
        } catch (_) { /* the ad is tried without a cover; TikTok says if it needs one */ }
        const camp = await stage("Campaign", () => ttCall("POST", "/campaign/create/", token, { body: p.campaign }));
        made.campaign_id = String(camp.campaign_id || "");
        const grp = await stage("Ad group", () => ttCall("POST", "/adgroup/create/", token, { body: p.adgroup(made.campaign_id, places) }));
        const adgroup_id = String(grp.adgroup_id || "");
        const ad = await stage("Ad", () => ttCall("POST", "/ad/create/", token, { body: p.ad(adgroup_id, identity, video_id, cover_id) }));
        return reply(200, { ok: true, status: p.off ? "off" : "on", campaign_id: made.campaign_id, adgroup_id, ad_ids: ad.ad_ids || [] });
      } catch (e) {
        return reply(e.stage ? 422 : 500, { error: String(e.message || e).slice(0, 250), stage: e.stage || null });
      }
    },
  };
};
