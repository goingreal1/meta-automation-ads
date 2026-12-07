// Potential reach for the all-platform builder (routes snap/reach and tiktok/reach). Read-only: nothing is created on either platform.
// Each route asks the platform how many people the ad set's country, age and gender could reach, and answers { ok, lower, upper, via }.
// Neither platform's estimate call is guaranteed to give a number for every account, so when it does not the answer is { ok: false, reason }
// (never a made-up number) and the dashboard says so. Results are kept for 10 minutes per ad account and targeting.
"use strict";

const NIGERIA = "2328926";
const cache = new Map();
const hold = (key, make) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 600000) return hit.v;
  return make().then((v) => { if (v && v.ok) cache.set(key, { at: Date.now(), v }); return v; });
};

// Finds a low and a high number in whatever the platform sent back (names differ: audience_size_minimum, min, lower… or a single audience_size).
function numbers(x, depth = 0) {
  if (x == null || depth > 5) return null;
  if (typeof x === "number") return { one: x };
  if (typeof x === "string" && /^\d+$/.test(x)) return { one: Number(x) };
  if (Array.isArray(x)) { for (const y of x) { const n = numbers(y, depth + 1); if (n) return n; } return null; }
  if (typeof x !== "object") return null;
  let lo = null, hi = null, one = null;
  for (const [k, v] of Object.entries(x)) {
    const num = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null;
    if (num == null) continue;
    if (/(min|lower|low)/i.test(k)) lo = num;
    else if (/(max|upper|high)/i.test(k)) hi = num;
    else if (/(audience_size|reach|size|count|estimate)/i.test(k) && !/(status|id)$/i.test(k)) one = num;
  }
  if (lo != null && hi != null) return { lo, hi };
  if (one != null) return { one };
  for (const v of Object.values(x)) { const n = numbers(v, depth + 1); if (n) return n; }
  return null;
}
const rating = (x) => { const j = JSON.stringify(x || {}); const m = j.match(/"(TOO_NARROW|NARROW|BALANCED|BROAD|FAIRLY_BROAD|TOO_BROAD|SPECIFIC|MEDIUM)"/i); return m ? m[1] : ""; };
const short = (e) => String((e && e.message) || e || "").replace(/^(Snapchat|TikTok) \d+ \(?[^:]*: ?/, "").slice(0, 160);

module.exports = function reach({ ttCall, ttTokenFor, ownConnection, reply, accessTokenFor, ADS_API }) {
  // a plain read of Snapchat's answer (the shared snapSend only understands create/update answers)
  const snapPost = async (url, token, body) => {
    const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || String(j.request_status || "SUCCESS").toUpperCase() === "ERROR") throw new Error(String(j.display_message || j.debug_message || j.error_description || (j.request_status ? "request " + j.request_status : "HTTP " + r.status)).slice(0, 160));
    return j;
  };
  return {
    async "/snap/reach"(who, b) {
      const c = await ownConnection(who, b.connection_id);
      if (!c) return reply(404, { error: "Connection not found." });
      const acct = (c.ad_accounts || []).find((x) => x.id === b.ad_account_id);
      if (!acct) return reply(400, { error: "That ad account is not on this Snapchat login." });
      const countries = (Array.isArray(b.countries) ? b.countries : []).map((x) => String(x).toLowerCase()).filter((x) => /^[a-z]{2}$/.test(x)).slice(0, 25);
      if (!countries.length) return reply(400, { error: "Choose a country." });
      const lo = Math.max(13, Math.min(50, Number(b.age_min) || 18)), hi = Math.max(lo, Math.min(50, Number(b.age_max) || 50));
      const g = String(b.gender || "").toUpperCase();
      const spec = { regulated_content: false, geos: countries.map((country_code) => ({ country_code })), demographics: [{ min_age: String(lo), max_age: String(hi), ...(g === "MALE" || g === "FEMALE" ? { gender: g } : {}) }] };
      const key = `snapreach|${acct.id}|${JSON.stringify(spec)}`;
      const out = await hold(key, async () => {
        const token = await accessTokenFor(c.id);
        const tries = [];
        // Snapchat's audience size estimate for a targeting spec (no ad squad needed)
        for (const [url, body] of [
          [`${ADS_API}/adaccounts/${acct.id}/targeting/audience_size_v2`, { targeting_spec: spec }],
          [`${ADS_API}/adaccounts/${acct.id}/targeting/audience_size_v2`, { targeting: spec }],
          [`${ADS_API}/adaccounts/${acct.id}/audience_size_v2`, { targeting_spec: spec }],
          [`${ADS_API}/adaccounts/${acct.id}/targeting/audience_size`, { targeting_spec: spec }],
          [`${ADS_API}/adaccounts/${acct.id}/targeting/reach_estimate`, { targeting_spec: spec }],
          [`${ADS_API}/targeting/audience_size_v2`, { ad_account_id: acct.id, targeting_spec: spec }],
          [`${ADS_API}/adaccounts/${acct.id}/targeting/estimates`, { targeting_spec: spec }],
        ]) {
          try {
            const j = await snapPost(url, token, body);
            const n = numbers(j);
            if (n && n.lo != null) return { ok: true, lower: n.lo, upper: n.hi, via: "snapchat" };
            if (n && n.one != null) return { ok: true, lower: n.one, upper: n.one, via: "snapchat" };
            tries.push(url.replace(ADS_API, "") .replace(acct.id, "{acct}") + ": no number in the answer " + JSON.stringify(j).slice(0, 160));
          } catch (e) { tries.push(url.replace(ADS_API, "").replace(acct.id, "{acct}") + ": " + short(e)); }
        }
        return { ok: false, reason: "Snapchat gave no estimate (" + tries.join("; ").slice(0, 700) + ")." };
      });
      return reply(200, out);
    },

    async "/tiktok/reach"(who, b) {
      const c = await ownConnection(who, b.connection_id, "tiktok");
      if (!c) return reply(404, { error: "Connection not found." });
      const acct = (c.ad_accounts || []).find((x) => x.id === String(b.ad_account_id));
      if (!acct) return reply(400, { error: "That ad account is not on this TikTok login." });
      const code = String(b.country || "NG").toUpperCase();
      if (!/^[A-Z]{2}$/.test(code)) return reply(400, { error: "Choose a country." });
      const ages = (Array.isArray(b.ages) ? b.ages : []).filter((v) => /^AGE_\d+_\d+$|^AGE_55_100$/.test(v));
      const gender = ["GENDER_MALE", "GENDER_FEMALE"].includes(b.gender) ? b.gender : "GENDER_UNLIMITED";
      const key = `ttreach|${acct.id}|${code}|${ages.join(",")}|${gender}|${b.goal || ""}`;
      const out = await hold(key, async () => {
        const token = await ttTokenFor(c.id), adv = acct.id;
        const objective = { sales: "WEB_CONVERSIONS", leads: "WEB_CONVERSIONS", traffic: "TRAFFIC", video: "VIDEO_VIEWS", reach: "REACH" }[b.goal] || "TRAFFIC";
        let ids = code === "NG" ? [NIGERIA] : [];
        if (!ids.length) {
          try {
            const list = (await ttCall("GET", "/tool/region/", token, { query: { advertiser_id: adv, placements: ["PLACEMENT_TIKTOK"], objective_type: objective } })).region_info || [];
            ids = list.filter((r) => r.level === "COUNTRY" && String(r.region_code || "").toUpperCase() === code).map((r) => r.location_id);
          } catch (e) { return { ok: false, reason: "TikTok would not list its countries (" + short(e) + ")." }; }
          if (!ids.length) return { ok: false, reason: "TikTok does not offer that country." };
        }
        const goalOf = { sales: "CONVERT", leads: "CONVERT", traffic: "CLICK", video: "ENGAGED_VIEW", reach: "REACH" }[b.goal] || "CLICK";
        const targeting = { advertiser_id: adv, objective_type: objective, optimize_goal: goalOf, ...(["sales", "leads", "traffic"].includes(b.goal) ? { promotion_type: "WEBSITE" } : {}), placement_type: "PLACEMENT_TYPE_NORMAL", placements: ["PLACEMENT_TIKTOK"], location_ids: ids, ...(ages.length ? { age_groups: ages } : {}), gender };
        const tries = [];
        // TikTok's audience size estimate (the one Ads Manager's "audience size" gauge uses). The first path that answers is used.
        for (const [method, path] of [["POST", "/tool/audience_size/estimate/"], ["POST", "/ad/audience_size/estimate/"], ["POST", "/adgroup/audience_size/estimate/"], ["GET", "/tool/audience_size/estimate/"]]) {
          try {
            const j = await ttCall(method, path, token, method === "GET" ? { query: targeting } : { body: targeting });
            const n = numbers(j);
            if (n && n.lo != null) return { ok: true, lower: n.lo, upper: n.hi, via: "tiktok", path };
            if (n && n.one != null) return { ok: true, lower: n.one, upper: n.one, via: "tiktok", path };
            const r = rating(j);
            if (r) return { ok: true, rating: r.replace(/_/g, " ").toLowerCase(), via: "tiktok", path };
            tries.push(path + ": no number in the answer " + JSON.stringify(j).slice(0, 160));
          } catch (e) { tries.push(path + ": " + short(e)); }
        }
        return { ok: false, reason: "TikTok gave no estimate (" + tries.join("; ").slice(0, 600) + ")." };
      });
      return reply(200, out);
    },
  };
};
